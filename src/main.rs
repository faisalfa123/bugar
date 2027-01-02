mod api;
mod app_admin;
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
use std::io::{self, Write};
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

    /// Setup atau perbarui akun Admin Aplikasi mandiri (terpisah dari akun pribadi, tanpa hak root/server)
    #[arg(long = "setup-admin", default_value_t = false)]
    pub setup_admin: bool,

    /// Username Admin Aplikasi (digunakan bersama --setup-admin)
    #[arg(long = "admin-username")]
    pub admin_username: Option<String>,

    /// Kata sandi Admin Aplikasi (digunakan bersama --setup-admin)
    #[arg(long = "admin-password")]
    pub admin_password: Option<String>,

    /// Nama tampilan Admin Aplikasi (digunakan bersama --setup-admin)
    #[arg(long = "admin-display-name")]
    pub admin_display_name: Option<String>,

    /// Batas slot pemegang lencana Admin (digunakan bersama --setup-admin)
    #[arg(long = "max-app-admins")]
    pub max_app_admins: Option<i64>,

    /// Ubah batas maksimal pemegang lencana Admin Aplikasi (khusus terminal server)
    #[arg(long = "set-max-app-admins")]
    pub set_max_app_admins: Option<i64>,

    /// Tampilkan daftar akun Admin Aplikasi dan pemegang lencana Admin
    #[arg(long = "app-admin-list", default_value_t = false)]
    pub app_admin_list: bool,

    /// Cabut lencana Admin dari user_id atau username tertentu
    #[arg(long = "app-admin-revoke-grant")]
    pub app_admin_revoke_grant: Option<String>,

    /// Buat Master Bridge Token (scope read, write, admin) khusus Bumiayu Hall
    #[arg(long = "bridge-master-create")]
    pub bridge_master_create: Option<String>,

    /// Tampilkan daftar metadata token Bridge tanpa secret atau hash
    #[arg(long = "bridge-token-list", default_value_t = false)]
    pub bridge_token_list: bool,

    /// Cabut token Bridge berdasarkan ID
    #[arg(long = "bridge-token-revoke")]
    pub bridge_token_revoke: Option<String>,
}

fn read_cli_line(prompt: &str) -> String {
    print!("{}", prompt);
    let _ = io::stdout().flush();
    let mut buf = String::new();
    let _ = io::stdin().read_line(&mut buf);
    buf.trim().to_string()
}

fn run_cli_commands_if_requested(args: &Args, database: &Database) -> Result<bool, Box<dyn std::error::Error>> {
    let mut handled = false;

    if let Some(limit) = args.set_max_app_admins {
        if !(1..=20).contains(&limit) {
            return Err("Batas --set-max-app-admins harus antara 1 sampai 20.".into());
        }
        database.set_max_app_admins(limit)?;
        println!("Batas maksimal pemegang lencana Admin Aplikasi diperbarui menjadi {}.", limit);
        handled = true;
    }

    if args.setup_admin {
        println!("==========================================================");
        println!("  Setup Admin Aplikasi BUGAR");
        println!("  Fungsi: akun pengelola khusus integrasi & lencana Admin.");
        println!("  Catatan: terpisah dari akun kebugaran pribadi dan TIDAK");
        println!("  memiliki hak root maupun kendali pengaturan server.");
        println!("==========================================================");

        if let Some(limit) = args.max_app_admins {
            if !(1..=20).contains(&limit) {
                return Err("Batas --max-app-admins harus antara 1 sampai 20.".into());
            }
            database.set_max_app_admins(limit)?;
        }

        let username = match args.admin_username.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            Some(u) => u.to_string(),
            None => read_cli_line("Username Admin Aplikasi: "),
        };
        if username.len() < 3 {
            return Err("Username Admin Aplikasi minimal 3 karakter.".into());
        }

        let password = match args.admin_password.as_deref().filter(|s| !s.is_empty()) {
            Some(p) => p.to_string(),
            None => read_cli_line("Kata sandi Admin Aplikasi (min. 4 karakter): "),
        };
        if password.len() < 4 {
            return Err("Kata sandi Admin Aplikasi minimal 4 karakter.".into());
        }

        let display_name = args
            .admin_display_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("Admin Aplikasi")
            .to_string();

        let pw_hash = AppState::hash_password(&password);
        let adm = database.upsert_app_admin(&username, &pw_hash, &display_name)?;
        println!("Akun Admin Aplikasi siap: {} ({})", adm.username, adm.display_name);
        println!("Batas slot lencana Admin: {}", database.get_max_app_admins());
        handled = true;
    }

    if args.app_admin_list {
        let admins = database.list_app_admins()?;
        let grants = database.list_app_admin_grants()?;
        let max_admins = database.get_max_app_admins();
        println!("Akun Admin Aplikasi Mandiri ({}):", admins.len());
        if admins.is_empty() {
            println!("  (belum ada, jalankan bugar --setup-admin)");
        } else {
            for (id, uname, dname, _) in admins {
                println!("  - {} | {} ({})", id, uname, dname);
            }
        }
        println!("Pemegang Lencana Admin ({}/{} slot):", grants.len(), max_admins);
        if grants.is_empty() {
            println!("  (belum ada akun pribadi yang ditautkan)");
        } else {
            for g in grants {
                println!("  - {} | @{} ({})", g.user_id, g.username, g.display_name);
            }
        }
        handled = true;
    }

    if let Some(ref target) = args.app_admin_revoke_grant {
        let removed = database.revoke_app_admin_badge(target)?;
        if removed == 0 {
            println!("Tautan lencana Admin untuk '{}' tidak ditemukan.", target);
        } else {
            println!("Lencana Admin untuk '{}' berhasil dicabut.", target);
        }
        handled = true;
    }

    if let Some(ref label) = args.bridge_master_create {
        let (id, raw_token) = bridge::create_master_bridge_token(database, label)?;
        println!("Master Bridge Token berhasil dibuat.");
        println!("ID     : {}", id);
        println!("Label  : {}", label.trim());
        println!("Scopes : read, write, admin");
        println!("Token  : {}", raw_token);
        println!("PENTING: Token ini hanya ditampilkan sekali. Tempelkan ke menu Admin Bumiayu Hall.");
        handled = true;
    }

    if args.bridge_token_list {
        let tokens = database.list_bridge_tokens()?;
        println!("Daftar Token Bridge ({}):", tokens.len());
        if tokens.is_empty() {
            println!("  (belum ada token)");
        } else {
            for t in tokens {
                let status = if t.revoked_at.is_some() { "dicabut" } else { "aktif" };
                let kind = if t.scopes.iter().any(|s| s == "admin") { "master" } else { "akun" };
                println!("  - {} | {} | {} | {} | scopes={}", t.id, t.label, kind, status, t.scopes.join(","));
            }
        }
        handled = true;
    }

    if let Some(ref tok_id) = args.bridge_token_revoke {
        let now = chrono::Utc::now().timestamp_millis();
        let updated = database.revoke_bridge_token(tok_id.trim(), now)?;
        if updated == 0 {
            println!("Token Bridge '{}' tidak ditemukan.", tok_id.trim());
        } else {
            println!("Token Bridge '{}' berhasil dicabut.", tok_id.trim());
        }
        handled = true;
    }

    Ok(handled)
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

    let is_cli_only = args.setup_admin
        || args.set_max_app_admins.is_some()
        || args.app_admin_list
        || args.app_admin_revoke_grant.is_some()
        || args.bridge_master_create.is_some()
        || args.bridge_token_list
        || args.bridge_token_revoke.is_some();

    if !is_cli_only {
        println!("==========================================================");
        println!("  BUGAR Edge Server v{}", env!("CARGO_PKG_VERSION"));
        println!("  Arsitektur : {}", std::env::consts::ARCH);
        println!("  Port Server: {} (HTTP lokal)", args.port);
        println!("  Database   : {}", db_path.display());
        println!("  Backup HDD : {}", args.hdd_dir);
        println!("  Secret .env: {} ({} karakter)", data_dir.join(".env").display(), session_secret.len());
        println!("==========================================================");
    }

    // Initialize Database
    let mut database = Database::open(&db_path)
        .map_err(|e| format!("Gagal menginisialisasi SQLite database: {:?}", e))?;

    if run_cli_commands_if_requested(&args, &database)? {
        return Ok(());
    }

    println!("SQLite database siap (WAL Mode, synchronous NORMAL).");

    // Disaster Recovery Check: If database is completely empty, check backup_latest.json
    let hdd_manager = HddManager::new(&args.hdd_dir);
    if hdd_manager.try_recover_empty_db(&mut database) {
        println!("Database dan akun berhasil dipulihkan dari cadangan HDD: {}", args.hdd_dir);
    }

    let state = AppState::new_with_secret(database, &args.hdd_dir, session_secret);
    if state.pin_hash.is_some() {
        println!("Proteksi PIN aktif (BUGAR_PIN terdeteksi).");
    } else {
        println!("Akses terbuka (BUGAR_PIN tidak disetel).");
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
            "/api/bridge/v1/users",
            get(bridge::bridge_users_handler).options(bridge::bridge_preflight_handler),
        )
        .route(
            "/api/bridge/v1/users/verify",
            post(bridge::bridge_verify_user_handler).options(bridge::bridge_preflight_handler),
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
        // Dedicated App Admin routes (separate from personal accounts, no root/server control)
        .route("/api/app-admin/status", get(app_admin::app_admin_status_handler))
        .route("/api/app-admin/login", post(app_admin::app_admin_login_handler))
        .route("/api/app-admin/link", post(app_admin::app_admin_link_handler))
        .route("/api/app-admin/grants/:user_id", delete(app_admin::app_admin_revoke_grant_handler))
        .route("/api/app-admin/logout", post(app_admin::app_admin_logout_handler))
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
