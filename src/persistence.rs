use sha2::{Digest, Sha256};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};

/// Checks whether a directory exists (or can be created) and is writable.
fn is_dir_writable(dir: &Path) -> bool {
    if !dir.exists() {
        if fs::create_dir_all(dir).is_err() {
            return false;
        }
    }
    let probe = dir.join(format!(".bugar_write_probe_{}", std::process::id()));
    match OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .open(&probe)
    {
        Ok(f) => {
            drop(f);
            let _ = fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

/// Loads KEY=VALUE pairs from a `.env` file without overriding existing environment variables.
pub fn load_env_file(path: &Path) {
    let content = match fs::read_to_string(path) {
        Ok(c) => c,
        Err(_) => return,
    };

    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let line = line.strip_prefix("export ").map(str::trim).unwrap_or(line);
        let Some((k, v)) = line.split_once('=') else {
            continue;
        };
        let key = k.trim();
        if key.is_empty() || std::env::var_os(key).is_some() {
            continue;
        }
        let mut val = v.trim().to_string();
        if ((val.starts_with('"') && val.ends_with('"'))
            || (val.starts_with('\'') && val.ends_with('\'')))
            && val.len() >= 2
        {
            val = val[1..val.len() - 1].to_string();
        }
        std::env::set_var(key, val);
    }
}

/// Returns a stable `BUGAR_SESSION_SECRET`, generating and persisting it in `<data_dir>/.env` once if missing.
pub fn ensure_session_secret(data_dir: &Path) -> String {
    if let Ok(existing) = std::env::var("BUGAR_SESSION_SECRET") {
        let trimmed = existing.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }

    let env_path = data_dir.join(".env");
    if env_path.exists() {
        load_env_file(&env_path);
        if let Ok(loaded) = std::env::var("BUGAR_SESSION_SECRET") {
            let trimmed = loaded.trim();
            if !trimmed.is_empty() {
                return trimmed.to_string();
            }
        }
    }

    let mut hasher = Sha256::new();
    hasher.update(uuid::Uuid::new_v4().as_bytes());
    hasher.update(uuid::Uuid::new_v4().as_bytes());
    hasher.update(chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default().to_le_bytes());
    let secret = format!("{:x}", hasher.finalize());

    if fs::create_dir_all(data_dir).is_ok() {
        let needs_leading_newline = fs::read_to_string(&env_path)
            .map(|c| !c.is_empty() && !c.ends_with('\n'))
            .unwrap_or(false);

        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&env_path) {
            let line = if needs_leading_newline {
                format!("\nBUGAR_SESSION_SECRET={}\n", secret)
            } else {
                format!("BUGAR_SESSION_SECRET={}\n", secret)
            };
            let _ = file.write_all(line.as_bytes());
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = fs::set_permissions(&env_path, fs::Permissions::from_mode(0o600));
            }
        }
    }

    std::env::set_var("BUGAR_SESSION_SECRET", &secret);
    secret
}

/// Resolves a persistent SQLite database path outside build/repo directories by default.
pub fn resolve_db_path(configured_path: &str, hdd_dir: &str) -> PathBuf {
    let p = Path::new(configured_path);

    // 1. Explicit absolute path
    if p.is_absolute() {
        return p.to_path_buf();
    }

    // 2. Explicit custom relative path (user explicitly overrode default "bugar.db")
    if configured_path != "bugar.db" {
        return p.to_path_buf();
    }

    // 3. systemd $STATE_DIRECTORY
    if let Ok(state_dir) = std::env::var("STATE_DIRECTORY") {
        let trimmed = state_dir.trim();
        if !trimmed.is_empty() {
            let dir = Path::new(trimmed);
            if is_dir_writable(dir) {
                return dir.join("bugar.db");
            }
        }
    }

    // 4. Existing writable Mastermind state directory
    let mm_state = Path::new("/var/lib/mastermind/bugar");
    if mm_state.exists() && is_dir_writable(mm_state) {
        return mm_state.join("bugar.db");
    }

    // 5. Existing writable systemd installer data directory
    let sys_state = Path::new("/var/lib/bugar");
    if sys_state.exists() && is_dir_writable(sys_state) {
        return sys_state.join("bugar.db");
    }

    // 6. Persistent user data directory ($XDG_DATA_HOME/bugar or $HOME/.local/share/bugar)
    let xdg_base = std::env::var("XDG_DATA_HOME")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| {
            std::env::var("HOME")
                .ok()
                .filter(|s| !s.trim().is_empty())
                .map(|h| PathBuf::from(h).join(".local").join("share"))
        });

    if let Some(base) = xdg_base {
        let bugar_dir = base.join("bugar");
        if is_dir_writable(&bugar_dir) {
            return bugar_dir.join("bugar.db");
        }
    }

    // 7. External HDD directory if present and writable
    let hdd_path = Path::new(hdd_dir);
    if hdd_path.exists() && is_dir_writable(hdd_path) {
        return hdd_path.join("bugar.db");
    }

    // 8. Last-resort fallback (warn loudly)
    eprintln!("⚠️ PERINGATAN: Tidak menemukan direktori data persisten yang dapat ditulis. Menggunakan /tmp/bugar.db (data dapat hilang saat reboot!).");
    PathBuf::from("/tmp/bugar.db")
}

/// One-time safe copy migration from legacy `<cwd>/bugar.db` to persistent `target_db_path`.
/// Never deletes the original legacy file.
pub fn migrate_legacy_db_if_needed(target_db_path: &Path, cwd: &Path) -> bool {
    if target_db_path.exists() {
        return false;
    }

    let legacy = cwd.join("bugar.db");
    if !legacy.exists() {
        return false;
    }

    let legacy_len = match fs::metadata(&legacy) {
        Ok(m) if m.is_file() => m.len(),
        _ => return false,
    };
    if legacy_len == 0 {
        return false;
    }

    // Avoid copying onto itself if target resolves to the same parent + file name
    if let (Ok(legacy_canon), Some(target_parent), Some(target_name)) = (
        fs::canonicalize(&legacy),
        target_db_path.parent(),
        target_db_path.file_name(),
    ) {
        if let Ok(target_parent_canon) = fs::canonicalize(target_parent) {
            if target_parent_canon.join(target_name) == legacy_canon {
                return false;
            }
        }
    }

    if let Some(parent) = target_db_path.parent() {
        if !parent.as_os_str().is_empty() && fs::create_dir_all(parent).is_err() {
            return false;
        }
    }

    if fs::copy(&legacy, target_db_path).is_err() {
        eprintln!(
            "⚠️ Gagal menyalin database lama dari {} ke {}",
            legacy.display(),
            target_db_path.display()
        );
        return false;
    }

    // Copy WAL/SHM sidecar files if present so recent uncommitted WAL frames are preserved
    for suffix in ["-wal", "-shm"] {
        let src_sidecar = PathBuf::from(format!("{}{}", legacy.display(), suffix));
        if src_sidecar.exists() && src_sidecar.is_file() {
            let dst_sidecar = PathBuf::from(format!("{}{}", target_db_path.display(), suffix));
            let _ = fs::copy(&src_sidecar, &dst_sidecar);
        }
    }

    println!(
        "📦 Migrasi otomatis 1×: salinan database lama dari {} berhasil dipindahkan ke {} (berkas asli tetap disimpan aman).",
        legacy.display(),
        target_db_path.display()
    );
    true
}
