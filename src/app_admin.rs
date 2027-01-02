use axum::{
    extract::{Path, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde::Deserialize;

use crate::api::AppState;
use crate::bridge::constant_time_eq;
use crate::models::{AppAdminGrantInfo, AppAdminSession, UserAccount};

fn extract_bearer(headers: &HeaderMap) -> Option<String> {
    let raw = headers.get(header::AUTHORIZATION)?.to_str().ok()?;
    let tok = raw.strip_prefix("Bearer ")?.trim();
    if tok.is_empty() {
        None
    } else {
        Some(tok.to_string())
    }
}

pub fn resolve_app_admin_session(state: &AppState, headers: &HeaderMap) -> Option<AppAdminSession> {
    let tok = extract_bearer(headers)?;
    let db = state.db.lock().ok()?;
    db.verify_app_admin_session(&tok).ok().flatten()
}

pub fn resolve_user_session(state: &AppState, headers: &HeaderMap) -> Option<UserAccount> {
    let tok = extract_bearer(headers)?;
    let db = state.db.lock().ok()?;
    db.verify_session(&tok).ok().flatten()
}

fn json_err(status: StatusCode, code: &str, message: impl Into<String>) -> Response {
    (
        status,
        Json(serde_json::json!({
            "ok": false,
            "error_code": code,
            "message": message.into(),
        })),
    )
        .into_response()
}

/// GET /api/app-admin/status
pub async fn app_admin_status_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Response {
    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Database sedang sibuk."),
    };

    let configured = db.count_app_admins().unwrap_or(0) > 0;
    let max_admins = db.get_max_app_admins();
    let grants: Vec<AppAdminGrantInfo> = db.list_app_admin_grants().unwrap_or_default();
    let used_slots = grants.len();

    let bearer = extract_bearer(&headers);
    let standalone = bearer
        .as_deref()
        .and_then(|t| db.verify_app_admin_session(t).ok().flatten());
    let user_acc = bearer
        .as_deref()
        .and_then(|t| db.verify_session(t).ok().flatten());
    let user_is_admin = user_acc
        .as_ref()
        .map(|u| db.is_user_app_admin(&u.id))
        .unwrap_or(false);

    let can_view_grants = standalone.is_some() || user_is_admin || state.verify_token(&headers);

    (
        StatusCode::OK,
        Json(serde_json::json!({
            "ok": true,
            "configured": configured,
            "max_app_admins": max_admins,
            "used_slots": used_slots,
            "standalone_admin": standalone.map(|s| serde_json::json!({
                "admin_id": s.admin_id,
                "username": s.username,
                "display_name": s.display_name,
            })),
            "user_is_app_admin": user_is_admin,
            "grants": if can_view_grants { grants } else { Vec::new() },
            "note": "Akun Admin Aplikasi terpisah dari akun pribadi dan tidak memiliki hak root atau pengaturan server. Batas jumlah pemegang lencana Admin hanya dapat diubah lewat terminal server."
        })),
    )
        .into_response()
}

#[derive(Debug, Deserialize)]
pub struct AppAdminCredsRequest {
    pub username: String,
    pub password: String,
}

/// POST /api/app-admin/login (standalone App Admin login, no personal fitness data)
pub async fn app_admin_login_handler(
    State(state): State<AppState>,
    Json(req): Json<AppAdminCredsRequest>,
) -> Response {
    let username = req.username.trim();
    if username.is_empty() || req.password.is_empty() {
        return json_err(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Username dan kata sandi Admin Aplikasi wajib diisi.",
        );
    }

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Database sedang sibuk."),
    };

    let admin = match db.find_app_admin_by_username(username) {
        Ok(Some(a)) => a,
        _ => {
            return json_err(
                StatusCode::UNAUTHORIZED,
                "INVALID_CREDENTIALS",
                "Username atau kata sandi Admin Aplikasi tidak sesuai.",
            );
        }
    };

    let input_hash = AppState::hash_password(&req.password);
    if !constant_time_eq(input_hash.as_bytes(), admin.password_hash.as_bytes()) {
        return json_err(
            StatusCode::UNAUTHORIZED,
            "INVALID_CREDENTIALS",
            "Username atau kata sandi Admin Aplikasi tidak sesuai.",
        );
    }

    match db.create_app_admin_session(&admin.id, &admin.username, &admin.display_name) {
        Ok(token) => (
            StatusCode::OK,
            Json(serde_json::json!({
                "ok": true,
                "token": token,
                "admin_id": admin.id,
                "username": admin.username,
                "display_name": admin.display_name,
                "message": "Login Admin Aplikasi berhasil (terpisah dari akun pribadi dan tanpa hak server/root)."
            })),
        )
            .into_response(),
        Err(_) => json_err(
            StatusCode::INTERNAL_SERVER_ERROR,
            "INTERNAL_ERROR",
            "Gagal membuat sesi Admin Aplikasi.",
        ),
    }
}

/// POST /api/app-admin/link (links the logged-in personal account to App Admin badge using App Admin credentials)
pub async fn app_admin_link_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<AppAdminCredsRequest>,
) -> Response {
    let user = match resolve_user_session(&state, &headers) {
        Some(u) => u,
        None => {
            return json_err(
                StatusCode::UNAUTHORIZED,
                "INVALID_TOKEN",
                "Masuk ke akun pribadi Bugar terlebih dahulu untuk menautkan lencana Admin.",
            );
        }
    };

    let username = req.username.trim();
    if username.is_empty() || req.password.is_empty() {
        return json_err(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Masukkan username dan kata sandi Admin Aplikasi.",
        );
    }

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Database sedang sibuk."),
    };

    let admin = match db.find_app_admin_by_username(username) {
        Ok(Some(a)) => a,
        _ => {
            return json_err(
                StatusCode::UNAUTHORIZED,
                "INVALID_CREDENTIALS",
                "Username atau kata sandi Admin Aplikasi tidak sesuai.",
            );
        }
    };

    let input_hash = AppState::hash_password(&req.password);
    if !constant_time_eq(input_hash.as_bytes(), admin.password_hash.as_bytes()) {
        return json_err(
            StatusCode::UNAUTHORIZED,
            "INVALID_CREDENTIALS",
            "Username atau kata sandi Admin Aplikasi tidak sesuai.",
        );
    }

    match db.grant_app_admin_badge(&user.id, &admin.id) {
        Ok(()) => (
            StatusCode::OK,
            Json(serde_json::json!({
                "ok": true,
                "user_id": user.id,
                "username": user.username,
                "display_name": user.display_name,
                "is_app_admin": true,
                "max_app_admins": db.get_max_app_admins(),
                "used_slots": db.list_app_admin_grants().map(|v| v.len()).unwrap_or(0),
                "message": "Lencana Admin Aplikasi berhasil ditautkan ke akun ini."
            })),
        )
            .into_response(),
        Err(msg) => json_err(StatusCode::CONFLICT, "SLOT_FULL", msg),
    }
}

/// DELETE /api/app-admin/grants/:user_id
pub async fn app_admin_revoke_grant_handler(
    State(state): State<AppState>,
    Path(user_id): Path<String>,
    headers: HeaderMap,
) -> Response {
    let standalone = resolve_app_admin_session(&state, &headers);
    let user_acc = resolve_user_session(&state, &headers);

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => return json_err(StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Database sedang sibuk."),
    };

    let user_is_admin = user_acc
        .as_ref()
        .map(|u| db.is_user_app_admin(&u.id))
        .unwrap_or(false);
    let is_self = user_acc
        .as_ref()
        .map(|u| u.id == user_id)
        .unwrap_or(false);

    if standalone.is_none() && !user_is_admin && !is_self {
        return json_err(
            StatusCode::UNAUTHORIZED,
            "INVALID_TOKEN",
            "Akses Admin Aplikasi diperlukan untuk mencabut lencana Admin.",
        );
    }

    match db.revoke_app_admin_badge(&user_id) {
        Ok(0) => json_err(StatusCode::NOT_FOUND, "NOT_FOUND", "Tautan Admin untuk akun tersebut tidak ditemukan."),
        Ok(_) => (
            StatusCode::OK,
            Json(serde_json::json!({
                "ok": true,
                "user_id": user_id,
                "message": "Lencana Admin Aplikasi berhasil dilepas."
            })),
        )
            .into_response(),
        Err(_) => json_err(StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Gagal melepas lencana Admin Aplikasi."),
    }
}

/// POST /api/app-admin/logout
pub async fn app_admin_logout_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Response {
    if let Some(tok) = extract_bearer(&headers) {
        if let Ok(db) = state.db.lock() {
            let _ = db.delete_app_admin_session(&tok);
        }
    }
    (
        StatusCode::OK,
        Json(serde_json::json!({ "ok": true, "message": "Sesi Admin Aplikasi ditutup." })),
    )
        .into_response()
}
