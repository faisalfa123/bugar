//! REST JSON Bridge API (`/api/bridge/v1/...`) for Bumiayu Hall integration.
//!
//! Security properties:
//! - Scoped integration tokens (`bhb_<base64url-32-bytes>`) passed via `X-Bridge-Token`.
//! - Only SHA-256 hex hashes are persisted in SQLite (`bridge_tokens`), never plaintext.
//! - Token comparison is constant-time across all active (non-revoked) hashes.
//! - Explicit per-token scopes (`read`, `write`).
//! - Idempotency replay (`bridge_idempotency`, 30-day retention) on `POST /api/bridge/v1/logs`.
//! - Strict local-only CORS allowlist (`localhost`, `127.0.0.1`, `192.168.*.*`, `100.*.*.*`, and `BRIDGE_ALLOWED_ORIGINS`).

use axum::{
    body::Body,
    extract::{Path, Query, Request, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
    Json,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::Read;

use crate::api::AppState;
use crate::db::{Database, ProfileIdentity};
use crate::models::*;

pub const BRIDGE_API_VERSION: &str = "1";
const BRIDGE_TOKEN_PREFIX: &str = "bhb_";
const BRIDGE_LOGS_ENDPOINT: &str = "POST /api/bridge/v1/logs";

// ============================================================================
// Uniform Error & Response Helpers
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BridgeErrorResponse {
    pub ok: bool,
    pub error_code: String,
    pub message: String,
}

pub fn bridge_error(status: StatusCode, code: &str, message: impl Into<String>) -> Response {
    (
        status,
        Json(BridgeErrorResponse {
            ok: false,
            error_code: code.to_string(),
            message: message.into(),
        }),
    )
        .into_response()
}

// ============================================================================
// Crypto & Constant-Time Token Utilities (zero extra dependencies)
// ============================================================================

/// Generates 32 cryptographically random bytes from `/dev/urandom` (fallback to UUIDv4 if unavailable).
fn random_32_bytes() -> [u8; 32] {
    let mut buf = [0u8; 32];
    if let Ok(mut f) = std::fs::File::open("/dev/urandom") {
        if f.read_exact(&mut buf).is_ok() {
            return buf;
        }
    }
    let u1 = uuid::Uuid::new_v4();
    let u2 = uuid::Uuid::new_v4();
    buf[..16].copy_from_slice(u1.as_bytes());
    buf[16..].copy_from_slice(u2.as_bytes());
    buf
}

/// RFC 4648 URL-safe base64 encoding without padding.
fn base64url_encode(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::with_capacity((input.len() * 4 + 2) / 3);
    let mut i = 0;
    while i + 3 <= input.len() {
        let n = ((input[i] as u32) << 16) | ((input[i + 1] as u32) << 8) | (input[i + 2] as u32);
        out.push(TABLE[((n >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 6) & 0x3f) as usize] as char);
        out.push(TABLE[(n & 0x3f) as usize] as char);
        i += 3;
    }
    let rem = input.len() - i;
    if rem == 1 {
        let n = (input[i] as u32) << 16;
        out.push(TABLE[((n >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3f) as usize] as char);
    } else if rem == 2 {
        let n = ((input[i] as u32) << 16) | ((input[i + 1] as u32) << 8);
        out.push(TABLE[((n >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 6) & 0x3f) as usize] as char);
    }
    out
}

pub fn generate_raw_bridge_token() -> String {
    let bytes = random_32_bytes();
    format!("{}{}", BRIDGE_TOKEN_PREFIX, base64url_encode(&bytes))
}

pub fn hash_bridge_token(raw_token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(raw_token.as_bytes());
    format!("{:x}", hasher.finalize())
}

/// Constant-time byte slice equality check.
pub fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn normalize_web_scopes(scopes: &[String]) -> Result<Vec<String>, (StatusCode, &'static str, &'static str)> {
    let mut out: Vec<String> = Vec::new();
    for s in scopes {
        let clean = s.trim().to_ascii_lowercase();
        match clean.as_str() {
            "read" | "write" => {
                if !out.iter().any(|x| x == &clean) {
                    out.push(clean);
                }
            }
            "admin" => {
                return Err((
                    StatusCode::FORBIDDEN,
                    "INSUFFICIENT_SCOPE",
                    "Master Bridge Token (scope 'admin') hanya boleh dibuat lewat terminal server (--bridge-master-create).",
                ));
            }
            _ => {
                return Err((
                    StatusCode::BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Scope hanya boleh berisi 'read' atau 'write'.",
                ));
            }
        }
    }
    if out.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Minimal satu scope ('read' atau 'write') harus dipilih.",
        ));
    }
    Ok(out)
}

/// Creates a Master Bridge Token (`read`, `write`, `admin`) exclusively from server CLI.
/// Returns `(id, raw_token_once)`.
pub fn create_master_bridge_token(db: &Database, label: &str) -> Result<(String, String), String> {
    let clean_label = label.trim();
    if clean_label.is_empty() || clean_label.len() > 80 {
        return Err("Label Master Token wajib diisi (maksimal 80 karakter).".to_string());
    }
    let id = format!("bt-master-{}", uuid::Uuid::new_v4());
    let raw_token = generate_raw_bridge_token();
    let token_hash = hash_bridge_token(&raw_token);
    let scopes = vec!["read".to_string(), "write".to_string(), "admin".to_string()];
    let now = chrono::Utc::now().timestamp_millis();
    db.create_bridge_token(
        &id,
        clean_label,
        &token_hash,
        &scopes,
        "",
        "Master Bridge (Admin)",
        now,
    )
    .map_err(|e| format!("Gagal menyimpan Master Bridge Token: {}", e))?;
    Ok((id, raw_token))
}

fn profile_display_name(prof: &ProfileIdentity, fallback: &str) -> String {
    let trimmed_name = prof.name.trim();
    if !trimmed_name.is_empty() {
        return trimmed_name.to_string();
    }
    if let Some(ref uname) = prof.username {
        let trimmed_u = uname.trim();
        if !trimmed_u.is_empty() {
            return trimmed_u.to_string();
        }
    }
    let trimmed_fb = fallback.trim();
    if !trimmed_fb.is_empty() {
        return trimmed_fb.to_string();
    }
    prof.id.clone()
}

enum CallerAuth {
    AppAdminStandalone,
    User {
        account: UserAccount,
        is_app_admin: bool,
    },
    PinOrOpen,
}

impl CallerAuth {
    fn can_manage_master(&self) -> bool {
        match self {
            CallerAuth::AppAdminStandalone | CallerAuth::PinOrOpen => true,
            CallerAuth::User { is_app_admin, .. } => *is_app_admin,
        }
    }

    fn session_account(&self) -> Option<&UserAccount> {
        match self {
            CallerAuth::User { account, .. } => Some(account),
            _ => None,
        }
    }
}

/// Verifies existing BUGAR auth (standalone App Admin session, personal user session, or PIN/open access).
fn authorize_admin(state: &AppState, headers: &HeaderMap) -> Option<CallerAuth> {
    if let Some(auth) = headers.get(header::AUTHORIZATION).and_then(|h| h.to_str().ok()) {
        if let Some(bearer) = auth.strip_prefix("Bearer ") {
            let token = bearer.trim();
            if !token.is_empty() {
                if let Ok(db) = state.db.lock() {
                    if let Ok(Some(_)) = db.verify_app_admin_session(token) {
                        return Some(CallerAuth::AppAdminStandalone);
                    }
                    if let Ok(Some(acc)) = db.verify_session(token) {
                        let is_app_admin = db.is_user_app_admin(&acc.id);
                        return Some(CallerAuth::User {
                            account: acc,
                            is_app_admin,
                        });
                    }
                }
            }
        }
    }
    if state.verify_token(headers) {
        return Some(CallerAuth::PinOrOpen);
    }
    None
}

#[derive(Debug, Clone)]
struct VerifiedBridgeToken {
    id: String,
    scopes: Vec<String>,
    account_id: String,
    account_name: String,
}

#[derive(Debug, Clone)]
struct ResolvedBridgeAccount {
    account_id: String,
    account_name: String,
}

/// Verifies `X-Bridge-Token` in constant time against all active SHA-256 token hashes.
fn verify_bridge_token(
    state: &AppState,
    headers: &HeaderMap,
) -> Result<VerifiedBridgeToken, Response> {
    let raw = match headers.get("x-bridge-token").and_then(|h| h.to_str().ok()) {
        Some(v) if !v.trim().is_empty() => v.trim(),
        _ => {
            return Err(bridge_error(
                StatusCode::UNAUTHORIZED,
                "INVALID_TOKEN",
                "Header X-Bridge-Token tidak ditemukan.",
            ));
        }
    };

    let candidate_hash = hash_bridge_token(raw);
    let candidate_bytes = candidate_hash.as_bytes();

    let db = match state.db.lock() {
        Ok(guard) => guard,
        Err(_) => {
            return Err(bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk. Silakan coba lagi.",
            ));
        }
    };

    let active_tokens = match db.list_active_bridge_token_hashes() {
        Ok(list) => list,
        Err(_) => {
            return Err(bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Gagal memverifikasi token integrasi.",
            ));
        }
    };

    let mut matched: Option<VerifiedBridgeToken> = None;
    for tok in active_tokens {
        if constant_time_eq(candidate_bytes, tok.token_hash.as_bytes()) {
            matched = Some(VerifiedBridgeToken {
                id: tok.id,
                scopes: tok.scopes,
                account_id: tok.account_id,
                account_name: tok.account_name,
            });
        }
    }

    match matched {
        Some(tok) => {
            let now = chrono::Utc::now().timestamp_millis();
            let _ = db.touch_bridge_token(&tok.id, now);
            Ok(tok)
        }
        None => Err(bridge_error(
            StatusCode::UNAUTHORIZED,
            "INVALID_TOKEN",
            "Token Bridge tidak valid atau sudah dicabut.",
        )),
    }
}

/// Strictly resolves the owning profile account for a verified bridge token.
/// Legacy v0.1.7 tokens with empty `account_id` are allowed only when there is a single profile.
fn resolve_token_account(
    db: &Database,
    tok: &VerifiedBridgeToken,
) -> Result<ResolvedBridgeAccount, Response> {
    let bound_id = tok.account_id.trim();
    if !bound_id.is_empty() {
        return match db.find_profile_identity(bound_id) {
            Ok(Some(prof)) => Ok(ResolvedBridgeAccount {
                account_name: profile_display_name(&prof, &tok.account_name),
                account_id: prof.id,
            }),
            Ok(None) => Err(bridge_error(
                StatusCode::NOT_FOUND,
                "NOT_FOUND",
                "Profil akun yang terikat pada token ini tidak ditemukan. Buat token baru untuk akun yang aktif.",
            )),
            Err(_) => Err(bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Gagal memvalidasi profil akun untuk token ini.",
            )),
        };
    }

    let profiles = match db.list_profile_identities() {
        Ok(list) => list,
        Err(_) => {
            return Err(bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Gagal membaca daftar profil pengguna.",
            ));
        }
    };

    if profiles.len() == 1 {
        let p = &profiles[0];
        return Ok(ResolvedBridgeAccount {
            account_id: p.id.clone(),
            account_name: profile_display_name(p, &tok.account_name),
        });
    }

    if profiles.len() > 1 {
        return Err(bridge_error(
            StatusCode::UNAUTHORIZED,
            "INVALID_TOKEN",
            "Token lama belum terikat ke akun tertentu dan server memiliki lebih dari satu profil. Buat token baru per akun di halaman Pengaturan.",
        ));
    }

    // No rows in user_profiles yet: allow temporary single-user fallback only if <= 1 account exists
    if db.count_accounts().unwrap_or(0) <= 1 {
        return Ok(ResolvedBridgeAccount {
            account_id: db.primary_user_id(),
            account_name: "Pengguna Bugar".to_string(),
        });
    }

    Err(bridge_error(
        StatusCode::UNAUTHORIZED,
        "INVALID_TOKEN",
        "Token lama belum terikat ke akun tertentu. Buat token baru per akun di halaman Pengaturan.",
    ))
}

fn is_master_token(tok: &VerifiedBridgeToken) -> bool {
    tok.scopes.iter().any(|s| s == "admin")
}

/// Resolves target account for a Bridge API request.
/// - Master tokens (`admin` scope) MUST provide `X-Bridge-Account-Id` matching an existing `accounts` or `user_profiles` row.
/// - Regular per-account tokens cannot override `X-Bridge-Account-Id` to a different account (returns 403).
fn resolve_request_account(
    db: &Database,
    tok: &VerifiedBridgeToken,
    headers: &HeaderMap,
) -> Result<ResolvedBridgeAccount, Response> {
    let header_acc_id = headers
        .get("x-bridge-account-id")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty());

    if is_master_token(tok) {
        let Some(target_id) = header_acc_id else {
            return Err(bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Master Bridge Token wajib menyertakan header X-Bridge-Account-Id.",
            ));
        };
        if let Ok(Some(acc)) = db.find_account_by_id(target_id) {
            let display = if acc.display_name.trim().is_empty() {
                acc.username
            } else {
                acc.display_name
            };
            return Ok(ResolvedBridgeAccount {
                account_id: acc.id,
                account_name: display,
            });
        }
        if let Ok(Some(prof)) = db.find_profile_identity(target_id) {
            return Ok(ResolvedBridgeAccount {
                account_name: profile_display_name(&prof, ""),
                account_id: prof.id,
            });
        }
        return Err(bridge_error(
            StatusCode::NOT_FOUND,
            "NOT_FOUND",
            "Akun dengan X-Bridge-Account-Id tersebut tidak ditemukan.",
        ));
    }

    let resolved = resolve_token_account(db, tok)?;
    if let Some(target_id) = header_acc_id {
        if target_id != resolved.account_id {
            return Err(bridge_error(
                StatusCode::FORBIDDEN,
                "INSUFFICIENT_SCOPE",
                "Token per-akun tidak boleh mengakses akun lain melalui X-Bridge-Account-Id.",
            ));
        }
    }
    Ok(resolved)
}

fn require_scope(scopes: &[String], needed: &str) -> Result<(), Response> {
    if scopes.iter().any(|s| s == needed) {
        Ok(())
    } else {
        Err(bridge_error(
            StatusCode::FORBIDDEN,
            "INSUFFICIENT_SCOPE",
            format!("Token tidak memiliki izin scope '{}' yang diperlukan.", needed),
        ))
    }
}

fn require_any_scope(scopes: &[String], allowed: &[&str]) -> Result<(), Response> {
    if scopes.iter().any(|s| allowed.contains(&s.as_str())) {
        Ok(())
    } else {
        Err(bridge_error(
            StatusCode::FORBIDDEN,
            "INSUFFICIENT_SCOPE",
            "Token tidak memiliki izin scope yang diperlukan.",
        ))
    }
}

// ============================================================================
// Local-Only CORS Middleware for `/api/bridge/v1/*`
// ============================================================================

fn parse_host_without_port(authority: &str) -> &str {
    // Reject credentials or weird paths in origin authority
    let clean = authority.split('/').next().unwrap_or(authority);
    if let Some(bracket_end) = clean.find(']') {
        &clean[..=bracket_end]
    } else {
        clean.split(':').next().unwrap_or(clean)
    }
}

fn is_allowed_ipv4_prefix(host: &str, prefix: &str) -> bool {
    let rest = match host.strip_prefix(prefix) {
        Some(r) => r,
        None => return false,
    };
    let parts: Vec<&str> = rest.split('.').collect();
    if parts.len() != 2 {
        return false;
    }
    parts.iter().all(|p| p.parse::<u8>().is_ok() && !p.is_empty())
}

fn is_allowed_origin(origin: &str) -> bool {
    let trimmed = origin.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        return false;
    }

    // Explicit env allowlist (comma-separated origins)
    if let Ok(extra) = std::env::var("BRIDGE_ALLOWED_ORIGINS") {
        for item in extra.split(',') {
            let allowed = item.trim().trim_end_matches('/');
            if !allowed.is_empty() && trimmed.eq_ignore_ascii_case(allowed) {
                return true;
            }
        }
    }

    // Local / LAN / Tailscale HTTP origins only
    if let Some(authority) = trimmed.strip_prefix("http://") {
        let host = parse_host_without_port(authority);
        if host.eq_ignore_ascii_case("localhost") || host == "127.0.0.1" {
            return true;
        }
        if is_allowed_ipv4_prefix(host, "192.168.") {
            return true;
        }
        if host.starts_with("100.") {
            let parts: Vec<&str> = host.split('.').collect();
            if parts.len() == 4 && parts.iter().all(|p| p.parse::<u8>().is_ok()) {
                return true;
            }
        }
    }

    false
}

pub async fn bridge_preflight_handler() -> StatusCode {
    StatusCode::NO_CONTENT
}

pub async fn bridge_cors_middleware(req: Request, next: Next) -> Response {
    let origin = req
        .headers()
        .get(header::ORIGIN)
        .and_then(|v| v.to_str().ok())
        .map(str::to_string);

    let is_preflight = req.method() == Method::OPTIONS;

    if let Some(ref orig) = origin {
        if !is_allowed_origin(orig) {
            if is_preflight {
                return bridge_error(
                    StatusCode::FORBIDDEN,
                    "INSUFFICIENT_SCOPE",
                    "Origin tidak diizinkan mengakses Bridge API lokal.",
                );
            }
            return next.run(req).await;
        }
    }

    let mut res = if is_preflight {
        Response::builder()
            .status(StatusCode::NO_CONTENT)
            .body(Body::empty())
            .unwrap_or_else(|_| StatusCode::NO_CONTENT.into_response())
    } else {
        next.run(req).await
    };

    if let Some(ref orig) = origin {
        if is_allowed_origin(orig) {
            if let Ok(hv) = HeaderValue::from_str(orig) {
                let h = res.headers_mut();
                h.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, hv);
                h.insert(
                    header::ACCESS_CONTROL_ALLOW_METHODS,
                    HeaderValue::from_static("GET, POST, DELETE, OPTIONS"),
                );
                h.insert(
                    header::ACCESS_CONTROL_ALLOW_HEADERS,
                    HeaderValue::from_static("Content-Type, Authorization, X-Bridge-Token, X-Bridge-Account-Id, Idempotency-Key"),
                );
                h.insert(header::VARY, HeaderValue::from_static("Origin"));
            }
        }
    }

    res
}

// ============================================================================
// Token Management Handlers (Protected by existing PIN / account / App Admin auth)
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct CreateBridgeTokenRequest {
    pub label: String,
    pub scopes: Vec<String>,
    pub account_id: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct BridgeTokenPublicInfo {
    pub id: String,
    pub label: String,
    pub scopes: Vec<String>,
    pub account_id: String,
    pub account_name: String,
    pub is_master: bool,
    pub created_at: i64,
    pub last_used_at: Option<i64>,
    pub revoked_at: Option<i64>,
}

/// POST /api/bridge/v1/tokens
pub async fn create_token_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let caller = match authorize_admin(&state, &headers) {
        Some(c) => c,
        None => {
            return bridge_error(
                StatusCode::UNAUTHORIZED,
                "INVALID_TOKEN",
                "Autentikasi PIN atau sesi login diperlukan untuk membuat token Bridge.",
            );
        }
    };
    let session_account = caller.session_account().cloned();

    let req: CreateBridgeTokenRequest = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(_) => {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Format JSON tidak valid. Kirim { \"label\": \"...\", \"scopes\": [\"read\", \"write\"], \"account_id\": \"...\" }.",
            );
        }
    };

    let label = req.label.trim();
    if label.is_empty() || label.len() > 80 {
        return bridge_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Label token wajib diisi (maksimal 80 karakter).",
        );
    }

    let scopes = match normalize_web_scopes(&req.scopes) {
        Ok(s) => s,
        Err((status, code, msg)) => return bridge_error(status, code, msg),
    };

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk.",
            );
        }
    };

    // Determine target account_id: explicit request -> active session -> single existing profile
    let target_account_id = match req
        .account_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(id) => id.to_string(),
        None => {
            if let Some(ref acc) = session_account {
                acc.id.clone()
            } else {
                let profiles = match db.list_profile_identities() {
                    Ok(list) => list,
                    Err(_) => {
                        return bridge_error(
                            StatusCode::INTERNAL_SERVER_ERROR,
                            "INTERNAL_ERROR",
                            "Gagal membaca daftar profil pengguna.",
                        );
                    }
                };
                if profiles.len() == 1 {
                    profiles[0].id.clone()
                } else if profiles.len() > 1 {
                    return bridge_error(
                        StatusCode::BAD_REQUEST,
                        "VALIDATION_ERROR",
                        "Terdapat lebih dari satu profil. Sertakan account_id yang ingin diikat ke token.",
                    );
                } else {
                    return bridge_error(
                        StatusCode::BAD_REQUEST,
                        "VALIDATION_ERROR",
                        "Belum ada profil pengguna di database. Buat atau sinkronkan profil terlebih dahulu.",
                    );
                }
            }
        }
    };

    // Strictly validate that target_account_id exists in user_profiles
    let profile = match db.find_profile_identity(&target_account_id) {
        Ok(Some(p)) => p,
        Ok(None) => {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Profil dengan account_id tersebut tidak ditemukan di database.",
            );
        }
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Gagal memvalidasi profil pengguna.",
            );
        }
    };

    let account_name = profile_display_name(&profile, "");
    let id = format!("bt-{}", uuid::Uuid::new_v4());
    let raw_token = generate_raw_bridge_token();
    let token_hash = hash_bridge_token(&raw_token);
    let now = chrono::Utc::now().timestamp_millis();

    if db
        .create_bridge_token(
            &id,
            label,
            &token_hash,
            &scopes,
            &profile.id,
            &account_name,
            now,
        )
        .is_err()
    {
        return bridge_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "INTERNAL_ERROR",
            "Gagal menyimpan token integrasi ke database.",
        );
    }

    (
        StatusCode::CREATED,
        Json(serde_json::json!({
            "ok": true,
            "id": id,
            "token": raw_token,
            "label": label,
            "scopes": scopes,
            "account_id": profile.id,
            "account_name": account_name,
            "created_at": now
        })),
    )
        .into_response()
}

/// GET /api/bridge/v1/tokens
pub async fn list_tokens_handler(State(state): State<AppState>, headers: HeaderMap) -> Response {
    if authorize_admin(&state, &headers).is_none() {
        return bridge_error(
            StatusCode::UNAUTHORIZED,
            "INVALID_TOKEN",
            "Autentikasi PIN atau sesi login diperlukan untuk melihat daftar token.",
        );
    }

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk.",
            );
        }
    };

    let profiles = db.list_profile_identities().unwrap_or_default();
    let profile_names: std::collections::HashMap<String, String> = profiles
        .iter()
        .map(|p| (p.id.clone(), profile_display_name(p, "")))
        .collect();

    match db.list_bridge_tokens() {
        Ok(rows) => {
            let tokens: Vec<BridgeTokenPublicInfo> = rows
                .into_iter()
                .map(|r| {
                    let is_master = r.scopes.iter().any(|s| s == "admin");
                    let live_name = if is_master {
                        "Master Bridge (Admin)".to_string()
                    } else if !r.account_id.is_empty() {
                        profile_names
                            .get(&r.account_id)
                            .cloned()
                            .unwrap_or(r.account_name)
                    } else {
                        r.account_name
                    };
                    BridgeTokenPublicInfo {
                        id: r.id,
                        label: r.label,
                        scopes: r.scopes,
                        account_id: r.account_id,
                        account_name: live_name,
                        is_master,
                        created_at: r.created_at,
                        last_used_at: r.last_used_at,
                        revoked_at: r.revoked_at,
                    }
                })
                .collect();
            (
                StatusCode::OK,
                Json(serde_json::json!({
                    "ok": true,
                    "tokens": tokens,
                    "profiles": profiles
                })),
            )
                .into_response()
        }
        Err(_) => bridge_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "INTERNAL_ERROR",
            "Gagal membaca daftar token integrasi.",
        ),
    }
}

/// DELETE /api/bridge/v1/tokens/:id
pub async fn revoke_token_handler(
    State(state): State<AppState>,
    Path(id): Path<String>,
    headers: HeaderMap,
) -> Response {
    let caller = match authorize_admin(&state, &headers) {
        Some(c) => c,
        None => {
            return bridge_error(
                StatusCode::UNAUTHORIZED,
                "INVALID_TOKEN",
                "Autentikasi PIN, akun Admin Aplikasi, atau sesi login diperlukan untuk mencabut token.",
            );
        }
    };

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk.",
            );
        }
    };

    match db.find_bridge_token_by_id(&id) {
        Ok(Some(rec)) => {
            if rec.scopes.iter().any(|s| s == "admin") && !caller.can_manage_master() {
                return bridge_error(
                    StatusCode::FORBIDDEN,
                    "INSUFFICIENT_SCOPE",
                    "Hanya pemegang lencana Admin Aplikasi atau sesi Admin yang dapat mencabut Master Bridge Token.",
                );
            }
        }
        Ok(None) => {
            return bridge_error(
                StatusCode::NOT_FOUND,
                "NOT_FOUND",
                "Token Bridge tidak ditemukan.",
            );
        }
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Gagal membaca metadata token integrasi.",
            );
        }
    }

    let now = chrono::Utc::now().timestamp_millis();
    match db.revoke_bridge_token(&id, now) {
        Ok(0) => bridge_error(
            StatusCode::NOT_FOUND,
            "NOT_FOUND",
            "Token Bridge tidak ditemukan.",
        ),
        Ok(_) => (
            StatusCode::OK,
            Json(serde_json::json!({
                "ok": true,
                "id": id,
                "revoked_at": now
            })),
        )
            .into_response(),
        Err(_) => bridge_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "INTERNAL_ERROR",
            "Gagal mencabut token integrasi.",
        ),
    }
}

// ============================================================================
// Bridge API Endpoints (Protected by `X-Bridge-Token` + Scope)
// ============================================================================

/// GET /api/bridge/v1/health
pub async fn bridge_health_handler(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let tok = match verify_bridge_token(&state, &headers) {
        Ok(v) => v,
        Err(resp) => return resp,
    };
    if let Err(resp) = require_any_scope(&tok.scopes, &["read", "write", "admin"]) {
        return resp;
    }

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk.",
            );
        }
    };

    let server_time = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true);
    if is_master_token(&tok) {
        let users_count = db.count_accounts().unwrap_or(0);
        return (
            StatusCode::OK,
            Json(serde_json::json!({
                "ok": true,
                "app": "bugar",
                "api_version": BRIDGE_API_VERSION,
                "scopes": tok.scopes,
                "is_master": true,
                "users_count": users_count,
                "server_time": server_time
            })),
        )
            .into_response();
    }

    let resolved = match resolve_token_account(&db, &tok) {
        Ok(r) => r,
        Err(resp) => return resp,
    };

    (
        StatusCode::OK,
        Json(serde_json::json!({
            "ok": true,
            "app": "bugar",
            "api_version": BRIDGE_API_VERSION,
            "scopes": tok.scopes,
            "is_master": false,
            "account_id": resolved.account_id,
            "account_name": resolved.account_name,
            "server_time": server_time
        })),
    )
        .into_response()
}

/// GET /api/bridge/v1/users (Master Bridge Token only, scope `admin`)
pub async fn bridge_users_handler(State(state): State<AppState>, headers: HeaderMap) -> Response {
    let tok = match verify_bridge_token(&state, &headers) {
        Ok(v) => v,
        Err(resp) => return resp,
    };
    if let Err(resp) = require_scope(&tok.scopes, "admin") {
        return resp;
    }

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk.",
            );
        }
    };

    match db.list_registered_accounts() {
        Ok(users) => (
            StatusCode::OK,
            Json(serde_json::json!({
                "ok": true,
                "users": users
            })),
        )
            .into_response(),
        Err(_) => bridge_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "INTERNAL_ERROR",
            "Gagal membaca daftar akun terdaftar.",
        ),
    }
}

#[derive(Debug, Deserialize)]
pub struct BridgeVerifyUserRequest {
    pub account_id: Option<String>,
    pub username: Option<String>,
    pub password: String,
}

/// POST /api/bridge/v1/users/verify (Master Bridge Token only, scope `admin`)
pub async fn bridge_verify_user_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let tok = match verify_bridge_token(&state, &headers) {
        Ok(v) => v,
        Err(resp) => return resp,
    };
    if let Err(resp) = require_scope(&tok.scopes, "admin") {
        return resp;
    }

    let req: BridgeVerifyUserRequest = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(_) => {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Format JSON tidak valid. Kirim username atau account_id beserta password.",
            );
        }
    };

    let acc_id = req.account_id.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let uname = req.username.as_deref().map(str::trim).filter(|s| !s.is_empty());
    if (acc_id.is_none() && uname.is_none()) || req.password.is_empty() {
        return bridge_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Akun (username atau account_id) dan kata sandi wajib diisi.",
        );
    }

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk.",
            );
        }
    };

    let found = if let Some(id) = acc_id {
        db.find_account_by_id(id)
    } else {
        db.find_account_by_username(uname.unwrap_or_default())
    };

    let account = match found {
        Ok(Some(a)) => a,
        Ok(None) => {
            return bridge_error(
                StatusCode::UNAUTHORIZED,
                "INVALID_CREDENTIALS",
                "Username atau kata sandi Bugar tidak sesuai.",
            );
        }
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Gagal memverifikasi akun.",
            );
        }
    };

    let input_hash = AppState::hash_password(&req.password);
    if !constant_time_eq(input_hash.as_bytes(), account.password_hash.as_bytes()) {
        return bridge_error(
            StatusCode::UNAUTHORIZED,
            "INVALID_CREDENTIALS",
            "Username atau kata sandi Bugar tidak sesuai.",
        );
    }

    let is_app_admin = db.is_user_app_admin(&account.id);
    let display_name = if account.display_name.trim().is_empty() {
        account.username.clone()
    } else {
        account.display_name.clone()
    };

    (
        StatusCode::OK,
        Json(serde_json::json!({
            "ok": true,
            "user": {
                "id": account.id,
                "username": account.username,
                "display_name": display_name,
                "is_app_admin": is_app_admin
            }
        })),
    )
        .into_response()
}

#[derive(Debug, Deserialize)]
pub struct SummaryQuery {
    pub date: Option<String>,
}

fn is_valid_date_str(s: &str) -> bool {
    chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok()
}

/// GET /api/bridge/v1/summary?date=YYYY-MM-DD
pub async fn bridge_summary_handler(
    State(state): State<AppState>,
    Query(query): Query<SummaryQuery>,
    headers: HeaderMap,
) -> Response {
    let tok = match verify_bridge_token(&state, &headers) {
        Ok(v) => v,
        Err(resp) => return resp,
    };
    if let Err(resp) = require_scope(&tok.scopes, "read") {
        return resp;
    }

    let target_date = match query.date.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(d) => {
            if !is_valid_date_str(d) {
                return bridge_error(
                    StatusCode::BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Format parameter date harus YYYY-MM-DD.",
                );
            }
            d.to_string()
        }
        None => chrono::Utc::now().format("%Y-%m-%d").to_string(),
    };

    let db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk.",
            );
        }
    };

    let resolved = match resolve_request_account(&db, &tok, &headers) {
        Ok(r) => r,
        Err(resp) => return resp,
    };
    let user_id = resolved.account_id.clone();
    let snap = match db.get_user_snapshot(&user_id) {
        Ok(s) => s,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Gagal mengambil ringkasan data dari database.",
            );
        }
    };

    let food_logs: Vec<&FoodLog> = snap
        .food_logs
        .iter()
        .filter(|f| f.date == target_date)
        .collect();
    let total_calories: f64 = food_logs.iter().map(|f| f.calories).sum();
    let total_protein_g: f64 = food_logs.iter().map(|f| f.protein_g).sum();
    let total_carbs_g: f64 = food_logs.iter().map(|f| f.carbs_g).sum();
    let total_fat_g: f64 = food_logs.iter().map(|f| f.fat_g).sum();

    let workout_logs: Vec<&WorkoutLog> = snap
        .workout_logs
        .iter()
        .filter(|w| w.date == target_date)
        .collect();
    let cardio_logs: Vec<&CardioLog> = snap
        .cardio_logs
        .iter()
        .filter(|c| c.date == target_date)
        .collect();
    let fat_burner_logs: Vec<&FatBurnerLog> = snap
        .fat_burner_logs
        .iter()
        .filter(|fb| fb.date == target_date)
        .collect();
    let daily_habit = snap.daily_habit_logs.iter().find(|h| h.date == target_date);
    let latest_body_metric = snap
        .body_metric_logs
        .iter()
        .max_by_key(|m| (&m.date, m.updated_at));

    let profile_summary = snap.profile.as_ref().map(|p| {
        serde_json::json!({
            "name": p.name,
            "goal": p.goal,
            "target_calories": p.target_calories,
            "target_protein_g": p.target_protein_g,
            "target_carbs_g": p.target_carbs_g,
            "target_fat_g": p.target_fat_g,
            "target_water_ml": p.target_water_ml
        })
    });

    (
        StatusCode::OK,
        Json(serde_json::json!({
            "ok": true,
            "account_id": resolved.account_id,
            "account_name": resolved.account_name,
            "date": target_date,
            "profile": profile_summary,
            "nutrition": {
                "total_calories": total_calories,
                "total_protein_g": total_protein_g,
                "total_carbs_g": total_carbs_g,
                "total_fat_g": total_fat_g,
                "count": food_logs.len(),
                "food_logs": food_logs
            },
            "workout_logs": workout_logs,
            "cardio_logs": cardio_logs,
            "fat_burner_logs": fat_burner_logs,
            "latest_body_metric": latest_body_metric,
            "daily_habit": daily_habit
        })),
    )
        .into_response()
}

// ============================================================================
// Bridge Write Payload (`POST /api/bridge/v1/logs`)
// ============================================================================

#[derive(Debug, Deserialize)]
pub struct BridgeFoodLogInput {
    pub food_name: String,
    #[serde(default = "default_meal_type")]
    pub meal_type: String,
    #[serde(default = "default_serving_count")]
    pub serving_count: f64,
    #[serde(default = "default_serving_unit")]
    pub serving_unit: String,
    #[serde(default)]
    pub calories: f64,
    #[serde(default)]
    pub protein_g: f64,
    #[serde(default)]
    pub carbs_g: f64,
    #[serde(default)]
    pub fat_g: f64,
    pub date: Option<String>,
}

fn default_meal_type() -> String {
    "snack".to_string()
}
fn default_serving_count() -> f64 {
    1.0
}
fn default_serving_unit() -> String {
    "porsi".to_string()
}

#[derive(Debug, Deserialize)]
pub struct BridgeWorkoutLogInput {
    pub routine_name: String,
    #[serde(default)]
    pub duration_minutes: u32,
    #[serde(default)]
    pub total_volume_kg: f64,
    pub notes: Option<String>,
    #[serde(default)]
    pub exercises: Vec<ExerciseItem>,
    pub date: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BridgeCardioLogInput {
    pub activity: String,
    #[serde(default)]
    pub distance_km: f64,
    pub duration_minutes: f64,
    #[allow(dead_code)]
    pub notes: Option<String>,
    pub calories_burned: Option<f64>,
    pub date: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BridgeFatBurnerLogInput {
    pub program_name: String,
    pub program_id: Option<String>,
    pub duration_seconds: u32,
    #[serde(default)]
    pub calories_burned: f64,
    #[serde(default = "default_true")]
    pub completed: bool,
    pub date: Option<String>,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Deserialize)]
pub struct BridgeBodyMetricInput {
    pub weight_kg: f64,
    pub neck_cm: Option<f64>,
    pub waist_cm: Option<f64>,
    pub hip_cm: Option<f64>,
    pub date: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BridgeDailyHabitInput {
    pub water_ml: Option<f64>,
    pub sleep_hours: Option<f64>,
    pub sleep_minutes: Option<u32>,
    pub sleep_quality: Option<u8>,
    pub steps: Option<u32>,
    pub is_rest_day: Option<bool>,
    pub date: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct BridgeLogsRequest {
    pub client_entry_id: Option<String>,
    pub date: Option<String>,
    #[serde(default)]
    pub food_logs: Vec<BridgeFoodLogInput>,
    #[serde(default)]
    pub workout_logs: Vec<BridgeWorkoutLogInput>,
    #[serde(default)]
    pub cardio_logs: Vec<BridgeCardioLogInput>,
    #[serde(default)]
    pub fat_burner_logs: Vec<BridgeFatBurnerLogInput>,
    #[serde(default)]
    pub body_metric_logs: Vec<BridgeBodyMetricInput>,
    #[serde(default)]
    pub daily_habit_logs: Vec<BridgeDailyHabitInput>,
}

/// POST /api/bridge/v1/logs
pub async fn bridge_logs_handler(
    State(state): State<AppState>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    let tok = match verify_bridge_token(&state, &headers) {
        Ok(v) => v,
        Err(resp) => return resp,
    };
    if let Err(resp) = require_scope(&tok.scopes, "write") {
        return resp;
    }

    let req: BridgeLogsRequest = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(_) => {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Payload JSON tidak valid atau rusak.",
            );
        }
    };

    // Determine idempotency key from header `Idempotency-Key` or body `client_entry_id`
    let idempotency_key = headers
        .get("idempotency-key")
        .and_then(|h| h.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| {
            req.client_entry_id
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string)
        });

    let default_date = match req.date.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(d) => {
            if !is_valid_date_str(d) {
                return bridge_error(
                    StatusCode::BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Format tanggal harus YYYY-MM-DD.",
                );
            }
            d.to_string()
        }
        None => chrono::Utc::now().format("%Y-%m-%d").to_string(),
    };

    let total_items = req.food_logs.len()
        + req.workout_logs.len()
        + req.cardio_logs.len()
        + req.fat_burner_logs.len()
        + req.body_metric_logs.len()
        + req.daily_habit_logs.len();

    if total_items == 0 {
        return bridge_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Minimal satu catatan (food_logs, workout_logs, cardio_logs, fat_burner_logs, body_metric_logs, atau daily_habit_logs) harus dikirim.",
        );
    }

    let now = chrono::Utc::now().timestamp_millis();

    let mut db = match state.db.lock() {
        Ok(g) => g,
        Err(_) => {
            return bridge_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "INTERNAL_ERROR",
                "Database sedang sibuk.",
            );
        }
    };

    let resolved = match resolve_request_account(&db, &tok, &headers) {
        Ok(r) => r,
        Err(resp) => return resp,
    };
    let user_id = resolved.account_id.clone();

    // Scope idempotency keys and generated row IDs strictly to the owning account
    let scoped_idempotency_key = idempotency_key
        .as_deref()
        .map(|k| format!("{}::{}", user_id, k));

    if let Some(ref scoped_key) = scoped_idempotency_key {
        if let Ok(Some((_status, stored_json))) =
            db.get_bridge_idempotency(scoped_key, BRIDGE_LOGS_ENDPOINT)
        {
            if let Ok(mut parsed) = serde_json::from_str::<serde_json::Value>(&stored_json) {
                if let Some(obj) = parsed.as_object_mut() {
                    obj.insert("idempotent_replay".to_string(), serde_json::json!(true));
                }
                return (StatusCode::OK, Json(parsed)).into_response();
            }
        }
    }

    let entry_seed = scoped_idempotency_key
        .as_deref()
        .map(|k| hash_bridge_token(k)[..12].to_string())
        .unwrap_or_else(|| {
            let unique = format!("{}::{}", user_id, uuid::Uuid::new_v4());
            hash_bridge_token(&unique)[..12].to_string()
        });

    let existing_snap = db.get_user_snapshot(&user_id).ok();
    let height_cm = existing_snap
        .as_ref()
        .and_then(|s| s.profile.as_ref())
        .map(|p| p.height_cm)
        .filter(|h| *h > 50.0)
        .unwrap_or(170.0);

    let mut payload = SyncPayload {
        client_timestamp: now,
        ..Default::default()
    };
    let mut entry_ids: Vec<String> = Vec::new();

    // Food logs
    for (i, item) in req.food_logs.iter().enumerate() {
        let name = item.food_name.trim();
        if name.is_empty() {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "food_name tidak boleh kosong.",
            );
        }
        if !item.calories.is_finite() || item.calories < 0.0 || item.calories > 20000.0 {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "calories harus berada di rentang 0 sampai 20000.",
            );
        }
        let date = item
            .date
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&default_date);
        if !is_valid_date_str(date) {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Format tanggal food_logs harus YYYY-MM-DD.",
            );
        }
        let id = format!("br-food-{}-{}", entry_seed, i);
        entry_ids.push(id.clone());
        payload.food_logs.push(FoodLog {
            id,
            user_id: user_id.clone(),
            date: date.to_string(),
            meal_type: item.meal_type.trim().to_string(),
            food_name: name.to_string(),
            serving_count: item.serving_count.max(0.1),
            serving_unit: item.serving_unit.trim().to_string(),
            calories: item.calories,
            protein_g: item.protein_g.max(0.0),
            carbs_g: item.carbs_g.max(0.0),
            fat_g: item.fat_g.max(0.0),
            updated_at: now,
        });
    }

    // Workout logs
    for (i, item) in req.workout_logs.iter().enumerate() {
        let name = item.routine_name.trim();
        if name.is_empty() {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "routine_name pada workout_logs tidak boleh kosong.",
            );
        }
        if item.duration_minutes == 0 || item.duration_minutes > 1440 {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "duration_minutes pada workout_logs harus antara 1 dan 1440.",
            );
        }
        let date = item
            .date
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&default_date);
        if !is_valid_date_str(date) {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Format tanggal workout_logs harus YYYY-MM-DD.",
            );
        }
        let id = format!("br-wo-{}-{}", entry_seed, i);
        entry_ids.push(id.clone());
        payload.workout_logs.push(WorkoutLog {
            id,
            user_id: user_id.clone(),
            date: date.to_string(),
            routine_name: name.to_string(),
            exercises: item.exercises.clone(),
            duration_minutes: item.duration_minutes,
            total_volume_kg: item.total_volume_kg.max(0.0),
            notes: item.notes.clone(),
            is_pr: false,
            updated_at: now,
        });
    }

    // Cardio logs
    for (i, item) in req.cardio_logs.iter().enumerate() {
        let act = item.activity.trim();
        if act.is_empty() {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "activity pada cardio_logs tidak boleh kosong.",
            );
        }
        if !item.distance_km.is_finite() || item.distance_km < 0.0 || item.distance_km > 500.0 {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "distance_km harus bernilai >= 0 dan <= 500.",
            );
        }
        if !item.duration_minutes.is_finite()
            || item.duration_minutes <= 0.0
            || item.duration_minutes > 1440.0
        {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "duration_minutes harus lebih dari 0.",
            );
        }
        let date = item
            .date
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&default_date);
        if !is_valid_date_str(date) {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Format tanggal cardio_logs harus YYYY-MM-DD.",
            );
        }
        let pace = if item.distance_km > 0.0 {
            item.duration_minutes / item.distance_km
        } else {
            0.0
        };
        let speed = if item.duration_minutes > 0.0 {
            item.distance_km / (item.duration_minutes / 60.0)
        } else {
            0.0
        };
        let cals = item
            .calories_burned
            .unwrap_or_else(|| (item.duration_minutes * 8.0).round());
        let id = format!("br-cardio-{}-{}", entry_seed, i);
        entry_ids.push(id.clone());
        payload.cardio_logs.push(CardioLog {
            id,
            user_id: user_id.clone(),
            date: date.to_string(),
            activity_type: act.to_string(),
            distance_km: item.distance_km,
            duration_minutes: item.duration_minutes,
            pace_min_km: (pace * 100.0).round() / 100.0,
            avg_speed_kmh: (speed * 100.0).round() / 100.0,
            calories_burned: cals.max(0.0),
            updated_at: now,
        });
    }

    // Fat burner logs
    for (i, item) in req.fat_burner_logs.iter().enumerate() {
        let name = item.program_name.trim();
        if name.is_empty() || item.duration_seconds == 0 {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "program_name wajib diisi dan duration_seconds harus > 0.",
            );
        }
        let date = item
            .date
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&default_date);
        if !is_valid_date_str(date) {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Format tanggal fat_burner_logs harus YYYY-MM-DD.",
            );
        }
        let id = format!("br-fb-{}-{}", entry_seed, i);
        entry_ids.push(id.clone());
        payload.fat_burner_logs.push(FatBurnerLog {
            id,
            user_id: user_id.clone(),
            date: date.to_string(),
            program_id: item
                .program_id
                .clone()
                .unwrap_or_else(|| "bridge-program".to_string()),
            program_name: name.to_string(),
            duration_seconds: item.duration_seconds,
            calories_burned: item.calories_burned.max(0.0),
            completed: item.completed,
            updated_at: now,
        });
    }

    // Body metric logs
    for (i, item) in req.body_metric_logs.iter().enumerate() {
        if !item.weight_kg.is_finite() || item.weight_kg < 10.0 || item.weight_kg > 400.0 {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "weight_kg harus berada di rentang 10 sampai 400 kg.",
            );
        }
        let date = item
            .date
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&default_date);
        if !is_valid_date_str(date) {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Format tanggal body_metric_logs harus YYYY-MM-DD.",
            );
        }
        let height_m = height_cm / 100.0;
        let bmi = ((item.weight_kg / (height_m * height_m)) * 10.0).round() / 10.0;
        let id = format!("br-body-{}-{}", entry_seed, i);
        entry_ids.push(id.clone());
        payload.body_metric_logs.push(BodyMetricLog {
            id,
            user_id: user_id.clone(),
            date: date.to_string(),
            weight_kg: item.weight_kg,
            neck_cm: item.neck_cm,
            waist_cm: item.waist_cm,
            hip_cm: item.hip_cm,
            bmi,
            body_fat_pct: None,
            updated_at: now,
        });
    }

    // Daily habit logs (additive water merge with existing day habit when present)
    for (i, item) in req.daily_habit_logs.iter().enumerate() {
        if let Some(w) = item.water_ml {
            if !w.is_finite() || w < 1.0 || w > 20000.0 {
                return bridge_error(
                    StatusCode::BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "water_ml harus berada di rentang 1 sampai 20000 ml.",
                );
            }
        }
        let sleep_mins = if let Some(m) = item.sleep_minutes {
            m
        } else if let Some(h) = item.sleep_hours {
            if !h.is_finite() || h < 0.0 || h > 24.0 {
                return bridge_error(
                    StatusCode::BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "sleep_hours harus berada di rentang 0 sampai 24 jam.",
                );
            }
            (h * 60.0).round() as u32
        } else {
            0
        };
        if sleep_mins > 1440 {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Durasi tidur tidak boleh melebihi 1440 menit (24 jam).",
            );
        }

        let date = item
            .date
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&default_date);
        if !is_valid_date_str(date) {
            return bridge_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Format tanggal daily_habit_logs harus YYYY-MM-DD.",
            );
        }

        let existing = existing_snap
            .as_ref()
            .and_then(|s| s.daily_habit_logs.iter().find(|h| h.date == date));
        let water_ml = existing.map(|h| h.water_ml).unwrap_or(0.0) + item.water_ml.unwrap_or(0.0);
        let final_sleep = if sleep_mins > 0 {
            sleep_mins
        } else {
            existing.map(|h| h.sleep_minutes).unwrap_or(0)
        };
        let final_quality = item
            .sleep_quality
            .unwrap_or_else(|| existing.map(|h| h.sleep_quality).unwrap_or(3));
        let final_steps = existing.map(|h| h.steps).unwrap_or(0) + item.steps.unwrap_or(0);
        let final_rest = item
            .is_rest_day
            .unwrap_or_else(|| existing.map(|h| h.is_rest_day).unwrap_or(false));

        let id = if i == 0 {
            format!("habit-{}-{}", user_id, date)
        } else {
            format!("habit-{}-{}-{}", user_id, date, i)
        };
        entry_ids.push(id.clone());
        payload.daily_habit_logs.push(DailyHabitLog {
            id,
            user_id: user_id.clone(),
            date: date.to_string(),
            water_ml,
            sleep_minutes: final_sleep,
            sleep_quality: final_quality,
            steps: final_steps,
            is_rest_day: final_rest,
            updated_at: now,
        });
    }

    match db.apply_sync_payload(&payload) {
        Ok(applied_count) => {
            state.mirror_full_backup(&db);
            let resp_body = serde_json::json!({
                "ok": true,
                "account_id": resolved.account_id,
                "applied_count": applied_count,
                "entry_ids": entry_ids,
                "idempotent_replay": false
            });
            if let Some(ref scoped_key) = scoped_idempotency_key {
                let stored = serde_json::to_string(&resp_body).unwrap_or_default();
                let _ = db.save_bridge_idempotency(
                    scoped_key,
                    BRIDGE_LOGS_ENDPOINT,
                    StatusCode::CREATED.as_u16() as i32,
                    &stored,
                    now,
                );
            }
            (StatusCode::CREATED, Json(resp_body)).into_response()
        }
        Err(_) => bridge_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "INTERNAL_ERROR",
            "Gagal menyimpan catatan ke database.",
        ),
    }
}
