mod api;
mod bridge;
mod db;
mod hdd;
mod mastermind;
mod models;
mod persistence;

use axum::{
    http::{header, HeaderMap, HeaderValue, StatusCode, Uri},
    middleware,
    response::{Html, IntoResponse, Response},
    routing::{delete, get, post},
    Router,
};
use clap::Parser;
use rust_embed::RustEmbed;
use std::net::SocketAddr;
use std::path::Path;
use tower_http::cors::CorsLayer;

use crate::api::AppState;
use crate::db::Database;
use crate::hdd::HddManager;

#[derive(RustEmbed)]
#[folder = "web/dist/"]
struct DistAsset;

#[derive(Parser, Debug)]
#[command(
    name = "bugar",
    author = "Faisal <faisal@bugar.local>",
    version,
    about = "BUGAR: All-in-One Fitness, Nutrition & Fat Burner Edge Server for ODROID-C2 (ARM64)"
)]
pub struct Args {
    /// Port to listen on (supports both --port, -p, and -port from Mastermind)
    #[arg(short = 'p', long = "port", default_value_t = 1200, env = "PORT")]
    pub port: u16,

    /// Path to SQLite database file
    #[arg(short = 'd', long = "db", default_value = "bugar.db", env = "BUGAR_DB_PATH")]
    pub db: String,

    /// Bind host address
    #[arg(long = "host", default_value = "0.0.0.0", env = "BUGAR_HOST")]
    pub host: String,

    /// External HDD Directory for human-readable backups & configuration
    #[arg(long = "hdd-dir", default_value = "/mnt/hdd1/bugar", env = "BUGAR_HDD_DIR")]
    pub hdd_dir: String,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Load local .env first without overriding explicit process environment variables
    let cwd = std::env::current_dir().unwrap_or_else(|_| std::path::PathBuf::from("."));
    persistence::load_env_file(&cwd.join(".env"));

    // Normalize arguments: Mastermind passes single-dash flags like "-port 1200" or "-db /path"
    // We rewrite them to double-dash standard flags "--port 1200" before Clap parses them.
    let raw_args: Vec<String> = std::env::args().collect();
    let normalized_args: Vec<String> = raw_args
        .into_iter()
        .map(|arg| {
            if arg == "-port" {
                "--port".to_string()
            } else if let Some(rest) = arg.strip_prefix("-port=") {
                format!("--port={}", rest)
            } else if arg == "-db" {
                "--db".to_string()
            } else if let Some(rest) = arg.strip_prefix("-db=") {
                format!("--db={}", rest)
            } else if arg == "-hdd-dir" {
                "--hdd-dir".to_string()
            } else {
                arg
            }
        })
        .collect();

    let args = Args::parse_from(normalized_args);
    let db_path = persistence::resolve_db_path(&args.db, &args.hdd_dir);
    let data_dir = db_path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));

    // Load persistent data dir .env as well (e.g. ~/.local/share/bugar/.env or /var/lib/bugar/.env)
    persistence::load_env_file(&data_dir.join(".env"));

    // One-time safe copy migration from legacy ./bugar.db (original file is never deleted)
    persistence::migrate_legacy_db_if_needed(&db_path, &cwd);

    let session_secret = persistence::ensure_session_secret(data_dir);

    println!("==========================================================");
    println!("  🏋️ BUGAR Edge Server v{}", env!("CARGO_PKG_VERSION"));
    println!("  Arsitektur : {}", std::env::consts::ARCH);
    println!("  Port Server: {} (HTTP lokal)", args.port);
    println!("  Database   : {}", db_path.display());
    println!("  Backup HDD : {}", args.hdd_dir);
    println!("  Secret .env: {} ({} karakter)", data_dir.join(".env").display(), session_secret.len());
    println!("==========================================================");

    // Initialize Database
    let mut database = Database::open(&db_path)
        .map_err(|e| format!("Gagal menginisialisasi SQLite database: {:?}", e))?;
    println!("✅ SQLite database siap (WAL Mode, synchronous NORMAL).");

    // Disaster Recovery Check: If database is completely empty, check backup_latest.json
    let hdd_manager = HddManager::new(&args.hdd_dir);
    if hdd_manager.try_recover_empty_db(&mut database) {
        println!("🎉 Database & akun berhasil dipulihkan dari cadangan HDD: {}", args.hdd_dir);
    }

    let state = AppState::new_with_secret(database, &args.hdd_dir, session_secret);
    if state.pin_hash.is_some() {
        println!("🔒 Proteksi PIN aktif (BUGAR_PIN terdeteksi).");
    } else {
        println!("ℹ️ Akses terbuka (BUGAR_PIN tidak disetel).");
    }

    // Scoped Bridge API routes for Bumiayu Hall with strict local-only CORS
    let bridge_routes = Router::new()
        .route(
            "/api/bridge/v1/tokens",
            post(bridge::create_token_handler)
                .get(bridge::list_tokens_handler)
                .options(bridge::bridge_preflight_handler),
        )
        .route(
            "/api/bridge/v1/tokens/:id",
            delete(bridge::revoke_token_handler).options(bridge::bridge_preflight_handler),
        )
        .route(
            "/api/bridge/v1/health",
            get(bridge::bridge_health_handler).options(bridge::bridge_preflight_handler),
        )
        .route(
            "/api/bridge/v1/summary",
            get(bridge::bridge_summary_handler).options(bridge::bridge_preflight_handler),
        )
        .route(
            "/api/bridge/v1/logs",
            post(bridge::bridge_logs_handler).options(bridge::bridge_preflight_handler),
        )
        .layer(middleware::from_fn(bridge::bridge_cors_middleware))
        .with_state(state.clone());

    // Existing Core Routes (unchanged permissive CORS)
    let core_routes = Router::new()
        // Core API Endpoints
        .route("/api/health", get(api::health_handler))
        .route("/api/auth/status", get(api::auth_status_handler))
        .route("/api/auth/verify", post(api::auth_verify_handler))
        .route("/api/auth/register", post(api::auth_register_handler))
        .route("/api/auth/login", post(api::auth_login_handler))
        .route("/api/auth/me", get(api::auth_me_handler))
        .route("/api/auth/logout", post(api::auth_logout_handler))
        .route("/api/cast/event", post(api::workout_cast_event_handler))
        .route("/api/cast/status", get(api::workout_cast_status_handler))
        .route("/api/health-connect/sync", post(api::health_connect_sync_handler))
        .route("/api/health-connect/status", get(api::health_connect_status_handler))
        .route("/api/health-connect/logs", get(api::health_connect_logs_handler))
        .route("/api/health-connect/import-batch", post(api::health_connect_batch_handler))
        .route("/api/media/*path", get(api::media_file_handler))
        .route("/api/sync", get(api::sync_get_handler).post(api::sync_post_handler))
        .route("/api/food-logs/:id", delete(api::delete_food_log_handler))
        .route("/api/mastermind/recommend", post(api::mastermind_recommend_handler))
        .route("/api/backup/export", get(api::backup_export_handler))
        .route("/api/backup/import", post(api::backup_import_handler))
        // HDD External Storage Endpoints
        .route("/api/hdd/status", get(api::hdd_status_handler))
        .route("/api/hdd/backup", post(api::hdd_backup_now_handler))
        .with_state(state)
        // Static assets fallback (rust-embed)
        .fallback(static_asset_handler)
        .layer(CorsLayer::permissive());

    let app = core_routes.merge(bridge_routes);

    let addr: SocketAddr = format!("{}:{}", args.host, args.port).parse()?;
    println!("🚀 Server mendengarkan pada http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    println!("👋 Server BUGAR berhenti dengan bersih.");
    Ok(())
}

/// Serve static embedded assets with HTTP Range support and SPA fallback to index.html
async fn static_asset_handler(uri: Uri, headers: HeaderMap) -> Response {
    let mut path = uri.path().trim_start_matches('/').to_string();

    if path.is_empty() {
        path = "index.html".to_string();
    }

    // Try finding exact file
    if let Some(content) = DistAsset::get(&path) {
        let mime = mime_guess::from_path(&path).first_or_octet_stream();
        let bytes = content.data.as_ref();
        let total = bytes.len();

        if let Some(range_val) = headers.get(header::RANGE).and_then(|v| v.to_str().ok()) {
            if let Some(spec) = range_val.strip_prefix("bytes=") {
                if let Some((start_str, end_str)) = spec.split_once('-') {
                    if let Ok(start) = start_str.trim().parse::<usize>() {
                        if start < total {
                            let end = if end_str.trim().is_empty() {
                                total - 1
                            } else {
                                end_str
                                    .trim()
                                    .parse::<usize>()
                                    .unwrap_or(total - 1)
                                    .min(total - 1)
                            };
                            if start <= end {
                                let slice = bytes[start..=end].to_vec();
                                return (
                                    StatusCode::PARTIAL_CONTENT,
                                    [
                                        (header::CONTENT_TYPE, HeaderValue::from_str(mime.as_ref()).unwrap()),
                                        (header::ACCEPT_RANGES, HeaderValue::from_static("bytes")),
                                        (
                                            header::CONTENT_RANGE,
                                            HeaderValue::from_str(&format!("bytes {}-{}/{}", start, end, total)).unwrap(),
                                        ),
                                        (header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=31536000, immutable")),
                                    ],
                                    slice,
                                )
                                    .into_response();
                            }
                        }
                    }
                    return (
                        StatusCode::RANGE_NOT_SATISFIABLE,
                        [(
                            header::CONTENT_RANGE,
                            HeaderValue::from_str(&format!("bytes */{}", total)).unwrap(),
                        )],
                    )
                        .into_response();
                }
            }
        }

        return (
            StatusCode::OK,
            [
                (header::CONTENT_TYPE, HeaderValue::from_str(mime.as_ref()).unwrap()),
                (header::ACCEPT_RANGES, HeaderValue::from_static("bytes")),
                (header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=31536000, immutable")),
            ],
            content.data,
        )
            .into_response();
    }

    // SPA Fallback: serve index.html for non-asset routes
    if let Some(index) = DistAsset::get("index.html") {
        return (
            StatusCode::OK,
            [
                (header::CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8")),
                (header::CACHE_CONTROL, HeaderValue::from_static("no-cache")),
            ],
            index.data,
        )
            .into_response();
    }

    // Fallback if web/dist hasn't been built yet during dev check
    Html(
        r#"<!DOCTYPE html>
<html>
<head><title>BUGAR Server Ready</title></head>
<body style="font-family:sans-serif;background:#090D16;color:#e2e8f0;text-align:center;padding:50px;">
  <h1>🏋️ BUGAR Edge Server Active</h1>
  <p>Static assets sedang dalam proses build frontend. API backend aktif di <code>/api/health</code>.</p>
</body>
</html>"#
    ).into_response()
}

async fn shutdown_signal() {
    tokio::signal::ctrl_c()
        .await
        .expect("Gagal mendengarkan sinyal shutdown");
    println!("\n🛑 Menerima sinyal interrupt, mematikan server...");
}
