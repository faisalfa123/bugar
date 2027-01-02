#[cfg(test)]
mod tests {
    use bugar::mastermind::{MastermindSolver, MASTER_FOODS, MASTER_WORKOUTS};
    use bugar::models::MastermindRequest;

    #[test]
    fn test_mastermind_solver_calorie_constraint() {
        let req = MastermindRequest {
            remaining_calories: 450.0,
            remaining_protein_g: 35.0,
            time_available_minutes: 15,
            preferred_location: "home".to_string(),
            meal_type: Some("lunch_dinner".to_string()),
        };

        let rec = MastermindSolver::solve(&req);
        assert!(!rec.recommended_foods.is_empty(), "Rekomendasi makanan tidak boleh kosong");
        assert!(rec.total_calories <= 450.0 * 1.2, "Kalori tidak boleh melebihi toleransi budget");
        assert!(rec.total_protein_g > 10.0, "Protein harus memenuhi nilai minimum");
        assert!(rec.recommended_fat_burner.is_some(), "Harus ada rekomendasi fat burner");
    }

    #[test]
    fn test_mastermind_catalog_integrity() {
        assert!(MASTER_FOODS.len() >= 10, "Katalog makanan harus minimal 10 item");
        assert!(MASTER_WORKOUTS.len() >= 5, "Katalog workout harus minimal 5 item");
    }

    #[test]
    fn test_db_food_log_delete_and_user_isolation() {
        use bugar::db::Database;
        use bugar::models::{FoodLog, SyncPayload, UserProfile};

        let db_path = std::env::temp_dir().join(format!("bugar_test_{}.db", std::process::id()));
        let _ = std::fs::remove_file(&db_path);

        {
            let mut db = Database::open(&db_path).expect("Gagal membuka database uji");
            let now = chrono::Utc::now().timestamp_millis();

            let mut profile_a = UserProfile::default();
            profile_a.id = "user-a".to_string();
            profile_a.name = "Pengguna A".to_string();
            profile_a.updated_at = now;

            let mut payload = SyncPayload::default();
            payload.profile = Some(profile_a);
            payload.food_logs = vec![
                FoodLog {
                    id: "food-a-1".to_string(),
                    user_id: "user-a".to_string(),
                    date: "2026-12-12".to_string(),
                    meal_type: "breakfast".to_string(),
                    food_name: "Nasi Putih".to_string(),
                    serving_count: 1.0,
                    serving_unit: "100g".to_string(),
                    calories: 130.0,
                    protein_g: 2.7,
                    carbs_g: 28.2,
                    fat_g: 0.3,
                    updated_at: now,
                },
                FoodLog {
                    id: "food-b-1".to_string(),
                    user_id: "user-b".to_string(),
                    date: "2026-12-12".to_string(),
                    meal_type: "lunch".to_string(),
                    food_name: "Dada Ayam".to_string(),
                    serving_count: 1.0,
                    serving_unit: "150g".to_string(),
                    calories: 247.0,
                    protein_g: 46.0,
                    carbs_g: 0.0,
                    fat_g: 5.4,
                    updated_at: now,
                },
            ];

            let count = db.apply_sync_payload(&payload).expect("Gagal apply sync payload");
            assert_eq!(count, 3);

            let snap_a = db.get_user_snapshot("user-a").expect("Gagal get_user_snapshot user-a");
            assert_eq!(snap_a.food_logs.len(), 1);
            assert_eq!(snap_a.food_logs[0].id, "food-a-1");

            let snap_b = db.get_user_snapshot("user-b").expect("Gagal get_user_snapshot user-b");
            assert_eq!(snap_b.food_logs.len(), 1);
            assert_eq!(snap_b.food_logs[0].id, "food-b-1");
            assert!(snap_b.profile.is_none());

            let deleted = db.delete_food_log("food-a-1").expect("Gagal delete_food_log");
            assert_eq!(deleted, 1);

            let snap_a_after = db.get_user_snapshot("user-a").expect("Gagal snapshot setelah hapus");
            assert!(snap_a_after.food_logs.is_empty());
        }

        let _ = std::fs::remove_file(&db_path);
        let _ = std::fs::remove_file(format!("{}-wal", db_path.display()));
        let _ = std::fs::remove_file(format!("{}-shm", db_path.display()));
    }

    #[test]
    fn test_db_rest_day_migration_and_sync() {
        use bugar::db::Database;
        use bugar::models::{DailyHabitLog, SyncPayload};
        use rusqlite::Connection;

        let db_path = std::env::temp_dir().join(format!("bugar_mig_test_{}.db", std::process::id()));
        let _ = std::fs::remove_file(&db_path);

        // Create legacy table without is_rest_day column
        {
            let conn = Connection::open(&db_path).expect("Gagal membuat DB lama");
            conn.execute_batch(
                "CREATE TABLE daily_habit_logs (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    date TEXT NOT NULL,
                    water_ml REAL NOT NULL,
                    sleep_minutes INTEGER NOT NULL,
                    sleep_quality INTEGER NOT NULL,
                    steps INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL
                );
                INSERT INTO daily_habit_logs (id, user_id, date, water_ml, sleep_minutes, sleep_quality, steps, updated_at)
                VALUES ('habit-default-user-2026-12-10', 'default-user', '2026-12-10', 1500, 420, 4, 5000, 1000);"
            ).expect("Gagal seeding DB lama");
        }

        // Open through Database::open -> should migrate safely without losing old row
        {
            let mut db = Database::open(&db_path).expect("Gagal membuka DB dengan migrasi");
            let initial_snap = db.get_full_snapshot().expect("Gagal membaca snapshot awal");
            assert_eq!(initial_snap.daily_habit_logs.len(), 1);
            assert!(!initial_snap.daily_habit_logs[0].is_rest_day);
            assert_eq!(initial_snap.daily_habit_logs[0].steps, 5000);

            let now = chrono::Utc::now().timestamp_millis();
            let mut payload = SyncPayload::default();
            payload.daily_habit_logs = vec![DailyHabitLog {
                id: "habit-user-rest-2026-12-13".to_string(),
                user_id: "user-rest".to_string(),
                date: "2026-12-13".to_string(),
                water_ml: 2000.0,
                sleep_minutes: 480,
                sleep_quality: 5,
                steps: 3200,
                is_rest_day: true,
                updated_at: now,
            }];

            db.apply_sync_payload(&payload).expect("Gagal sinkronisasi rest day");

            let user_snap = db.get_user_snapshot("user-rest").expect("Gagal get_user_snapshot");
            assert_eq!(user_snap.daily_habit_logs.len(), 1);
            assert!(user_snap.daily_habit_logs[0].is_rest_day);

            let full_snap = db.get_full_snapshot().expect("Gagal get_full_snapshot");
            let rest_entry = full_snap
                .daily_habit_logs
                .iter()
                .find(|h| h.id == "habit-user-rest-2026-12-13")
                .expect("Entri rest day harus ada di full snapshot");
            assert!(rest_entry.is_rest_day);
        }

        let _ = std::fs::remove_file(&db_path);
        let _ = std::fs::remove_file(format!("{}-wal", db_path.display()));
        let _ = std::fs::remove_file(format!("{}-shm", db_path.display()));
    }

    #[test]
    fn test_db_health_connect_sync_batch_and_logs() {
        use bugar::db::Database;
        use bugar::models::HealthConnectPayload;

        let db_path = std::env::temp_dir().join(format!("bugar_hc_test_{}.db", std::process::id()));
        let _ = std::fs::remove_file(&db_path);

        {
            let mut db = Database::open(&db_path).expect("Gagal membuka DB health test");

            db.save_health_connect_log(&HealthConnectPayload {
                user_id: "user-a".to_string(),
                source: "apple_health".to_string(),
                date: "2026-12-12".to_string(),
                steps: Some(8450),
                active_calories: Some(320.5),
                heart_rate_avg: Some(72),
                sleep_minutes: Some(450),
                distance_km: Some(6.2),
            }).expect("Gagal simpan health log user-a");

            let batch = vec![
                HealthConnectPayload {
                    user_id: "user-a".to_string(),
                    source: "apple_health".to_string(),
                    date: "2026-12-13".to_string(),
                    steps: Some(9100),
                    active_calories: Some(380.0),
                    heart_rate_avg: Some(70),
                    sleep_minutes: Some(460),
                    distance_km: Some(6.8),
                },
                HealthConnectPayload {
                    user_id: "user-b".to_string(),
                    source: "apple_health".to_string(),
                    date: "2026-12-12".to_string(),
                    steps: Some(4100),
                    active_calories: Some(150.0),
                    heart_rate_avg: Some(78),
                    sleep_minutes: Some(390),
                    distance_km: Some(3.0),
                },
            ];
            let saved_count = db.save_health_connect_batch(&batch).expect("Gagal batch save");
            assert_eq!(saved_count, 2);

            let logs_a = db.get_health_connect_logs(Some("user-a"), 10).expect("Gagal baca logs user-a");
            assert_eq!(logs_a.len(), 2);
            assert_eq!(logs_a[0].date, "2026-12-13");
            assert_eq!(logs_a[0].steps, Some(9100));

            let logs_b = db.get_health_connect_logs(Some("user-b"), 10).expect("Gagal baca logs user-b");
            assert_eq!(logs_b.len(), 1);
            assert_eq!(logs_b[0].steps, Some(4100));

            let snap_a = db.get_user_snapshot("user-a").expect("Gagal get_user_snapshot user-a");
            assert_eq!(snap_a.daily_habit_logs.len(), 2);
            let dec12 = snap_a.daily_habit_logs.iter().find(|h| h.date == "2026-12-12").unwrap();
            assert_eq!(dec12.steps, 8450);
            assert_eq!(dec12.sleep_minutes, 450);
        }

        let _ = std::fs::remove_file(&db_path);
        let _ = std::fs::remove_file(format!("{}-wal", db_path.display()));
        let _ = std::fs::remove_file(format!("{}-shm", db_path.display()));
    }

    #[test]
    fn test_resolve_db_path_prefers_persistent_dir_and_migrates_legacy() {
        use bugar::db::Database;
        use bugar::models::{FoodLog, SyncPayload};
        use bugar::persistence::migrate_legacy_db_if_needed;

        let base = std::env::temp_dir().join(format!("bugar_legacy_mig_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let old_cwd = base.join("repo");
        let target_dir = base.join("persistent");
        std::fs::create_dir_all(&old_cwd).unwrap();
        let legacy_db = old_cwd.join("bugar.db");
        let target_db = target_dir.join("bugar.db");

        {
            let db = Database::open(&legacy_db).expect("Gagal membuat DB lama");
            let acc = db
                .create_account("budi", "hash_budi", "Budi")
                .expect("Gagal membuat akun lama");
            let now = chrono::Utc::now().timestamp_millis();
            let payload = SyncPayload {
                food_logs: vec![FoodLog {
                    id: "food-leg-1".to_string(),
                    user_id: acc.id,
                    date: "2026-12-27".to_string(),
                    meal_type: "breakfast".to_string(),
                    food_name: "Nasi Uduk".to_string(),
                    serving_count: 1.0,
                    serving_unit: "porsi".to_string(),
                    calories: 320.0,
                    protein_g: 10.0,
                    carbs_g: 42.0,
                    fat_g: 12.0,
                    updated_at: now,
                }],
                ..Default::default()
            };
            let mut db_mut = db;
            db_mut.apply_sync_payload(&payload).expect("Gagal simpan log lama");
        }

        let migrated = migrate_legacy_db_if_needed(&target_db, &old_cwd);
        assert!(migrated, "Migrasi salinan harus berjalan ketika target belum ada");
        assert!(legacy_db.exists(), "File legacy ./bugar.db asli tidak boleh dihapus");
        assert!(target_db.exists(), "File database persisten baru harus terbuat");

        {
            let db_after = Database::open(&target_db).expect("Gagal buka DB persisten");
            let acc = db_after
                .find_account_by_username("budi")
                .expect("Query akun gagal")
                .expect("Akun lama harus ikut termigrasi");
            assert_eq!(acc.display_name, "Budi");
            let snap = db_after.get_user_snapshot(&acc.id).expect("Snapshot gagal");
            assert_eq!(snap.food_logs.len(), 1);
            assert_eq!(snap.food_logs[0].food_name, "Nasi Uduk");
        }

        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn test_pre_migration_backup_created_on_legacy_schema() {
        use bugar::db::Database;
        use rusqlite::Connection;

        let dir = std::env::temp_dir().join(format!("bugar_bak_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("bugar.db");

        {
            let conn = Connection::open(&db_path).expect("Gagal membuat DB versi 0");
            conn.execute_batch(
                "CREATE TABLE daily_habit_logs (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    date TEXT NOT NULL,
                    water_ml REAL NOT NULL,
                    sleep_minutes INTEGER NOT NULL,
                    sleep_quality INTEGER NOT NULL,
                    steps INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL
                );
                INSERT INTO daily_habit_logs VALUES ('h1', 'u1', '2026-12-20', 1800, 420, 4, 6500, 1000);",
            )
            .expect("Gagal seed DB lama");
        }

        let db = Database::open(&db_path).expect("Gagal migrasi DB");
        let snap = db.get_full_snapshot().expect("Gagal baca snapshot");
        assert_eq!(snap.daily_habit_logs.len(), 1);
        assert_eq!(snap.daily_habit_logs[0].steps, 6500);
        assert!(!snap.daily_habit_logs[0].is_rest_day);

        let backups: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().starts_with("bugar.db.bak-"))
            .collect();
        assert!(!backups.is_empty(), "Backup otomatis .bak-* harus dibuat sebelum migrasi schema");

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_hdd_full_backup_recovers_accounts_and_sessions() {
        use bugar::db::Database;
        use bugar::hdd::HddManager;
        use bugar::models::{FoodLog, SyncPayload, UserProfile};

        let base = std::env::temp_dir().join(format!("bugar_hdd_rec_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let src_db_path = base.join("src.db");
        let new_db_path = base.join("fresh.db");
        let hdd_dir = base.join("hdd");
        std::fs::create_dir_all(&base).unwrap();

        let hdd = HddManager::new(hdd_dir.to_str().unwrap());
        let saved_token: String;
        let saved_user_id: String;

        {
            let mut db = Database::open(&src_db_path).expect("Gagal buka src DB");
            let acc = db
                .create_account("sari", "hash_sari", "Sari")
                .expect("Gagal buat akun");
            saved_user_id = acc.id.clone();
            saved_token = db.create_session(&acc.id).expect("Gagal buat sesi");
            let now = chrono::Utc::now().timestamp_millis();
            let mut profile = UserProfile::default();
            profile.id = acc.id.clone();
            profile.name = "Sari".to_string();
            profile.updated_at = now;
            let payload = SyncPayload {
                profile: Some(profile),
                food_logs: vec![FoodLog {
                    id: "f-sari-1".to_string(),
                    user_id: acc.id,
                    date: "2026-12-27".to_string(),
                    meal_type: "lunch".to_string(),
                    food_name: "Soto Ayam".to_string(),
                    serving_count: 1.0,
                    serving_unit: "mangkok".to_string(),
                    calories: 310.0,
                    protein_g: 22.0,
                    carbs_g: 28.0,
                    fat_g: 11.0,
                    updated_at: now,
                }],
                ..Default::default()
            };
            db.apply_sync_payload(&payload).expect("Gagal simpan payload");
            let full = db.get_full_backup_snapshot().expect("Gagal ambil full backup");
            hdd.write_full_backup(&full).expect("Gagal tulis HDD backup");
        }

        // Open brand-new empty DB and verify full recovery including account + active session
        {
            let mut fresh_db = Database::open(&new_db_path).expect("Gagal buka fresh DB");
            assert!(fresh_db.is_empty().unwrap(), "DB baru harus kosong");
            let recovered = hdd.try_recover_empty_db(&mut fresh_db);
            assert!(recovered, "Disaster recovery harus berhasil memulihkan DB kosong");

            let session_acc = fresh_db
                .verify_session(&saved_token)
                .expect("Query sesi gagal")
                .expect("Token sesi lama harus tetap valid pasca pemulihan");
            assert_eq!(session_acc.id, saved_user_id);
            assert_eq!(session_acc.password_hash, "hash_sari");

            let snap = fresh_db.get_user_snapshot(&saved_user_id).expect("Snapshot gagal");
            assert_eq!(snap.profile.unwrap().name, "Sari");
            assert_eq!(snap.food_logs.len(), 1);
            assert_eq!(snap.food_logs[0].food_name, "Soto Ayam");
        }

        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn test_session_secret_env_persists_across_restarts() {
        use bugar::persistence::ensure_session_secret;

        let dir = std::env::temp_dir().join(format!("bugar_env_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();

        let prev = std::env::var("BUGAR_SESSION_SECRET").ok();
        std::env::remove_var("BUGAR_SESSION_SECRET");

        let first = ensure_session_secret(&dir);
        assert_eq!(first.len(), 64, "Secret harus berupa hex SHA-256 64 karakter");

        // Simulate restart with cleared process env var -> must reload exact same secret from .env
        std::env::remove_var("BUGAR_SESSION_SECRET");
        let second = ensure_session_secret(&dir);
        assert_eq!(first, second, "Secret sesi harus stabil lintas restart");

        match prev {
            Some(v) => std::env::set_var("BUGAR_SESSION_SECRET", v),
            None => std::env::remove_var("BUGAR_SESSION_SECRET"),
        }
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_bridge_token_hash_constant_time_and_revoke() {
        use bugar::bridge::{constant_time_eq, generate_raw_bridge_token, hash_bridge_token};
        use bugar::db::Database;

        let dir = std::env::temp_dir().join(format!("bugar_bridge_tok_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("bugar.db");

        let raw = generate_raw_bridge_token();
        assert!(raw.starts_with("bhb_"), "Token mentah harus berawalan bhb_");
        assert!(raw.len() >= 47, "Token mentah harus memuat minimal 32 byte base64url");

        let hash = hash_bridge_token(&raw);
        assert_eq!(hash.len(), 64, "Hash token harus SHA-256 hex 64 karakter");
        assert_ne!(hash, raw, "Hash tidak boleh sama dengan token mentah");
        assert!(constant_time_eq(hash.as_bytes(), hash_bridge_token(&raw).as_bytes()));
        assert!(!constant_time_eq(hash.as_bytes(), hash_bridge_token("bhb_salah").as_bytes()));

        let db = Database::open(&db_path).expect("Gagal buka DB");
        let now = chrono::Utc::now().timestamp_millis();
        db.create_bridge_token(
            "bt-1",
            "Bumiayu Hall",
            &hash,
            &["read".to_string()],
            "usr-ayah",
            "Ayah",
            now,
        )
        .expect("Gagal simpan token");

        let listed = db.list_bridge_tokens().expect("Gagal list token");
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].label, "Bumiayu Hall");
        assert_eq!(listed[0].scopes, vec!["read".to_string()]);
        assert_eq!(listed[0].account_id, "usr-ayah");
        assert_eq!(listed[0].account_name, "Ayah");
        assert!(listed[0].revoked_at.is_none());

        let active = db.list_active_bridge_token_hashes().expect("Gagal list hash aktif");
        assert_eq!(active.len(), 1);
        assert_eq!(active[0].token_hash, hash);
        assert_eq!(active[0].account_id, "usr-ayah");

        let revoked_rows = db.revoke_bridge_token("bt-1", now + 10).expect("Gagal revoke");
        assert_eq!(revoked_rows, 1);

        let active_after = db.list_active_bridge_token_hashes().expect("Gagal list hash setelah revoke");
        assert!(active_after.is_empty(), "Token yang dicabut tidak boleh aktif lagi");

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_bridge_idempotency_store_and_retention() {
        use bugar::db::Database;

        let dir = std::env::temp_dir().join(format!("bugar_bridge_idem_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("bugar.db");

        let db = Database::open(&db_path).expect("Gagal buka DB");
        let now = chrono::Utc::now().timestamp_millis();
        let ep = "POST /api/bridge/v1/logs";
        let resp = r#"{"ok":true,"applied_count":1,"entry_ids":["e1"],"idempotent_replay":false}"#;

        db.save_bridge_idempotency("hall-key-1", ep, 201, resp, now)
            .expect("Gagal simpan idempotency");
        let hit = db
            .get_bridge_idempotency("hall-key-1", ep)
            .expect("Gagal query idempotency")
            .expect("Key baru harus ditemukan");
        assert_eq!(hit.0, 201);
        assert_eq!(hit.1, resp);

        let miss = db
            .get_bridge_idempotency("hall-key-1", "POST /api/bridge/v1/other")
            .expect("Gagal query endpoint lain");
        assert!(miss.is_none());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_bridge_tokens_v3_to_v4_idempotent_migration() {
        use bugar::db::Database;
        use rusqlite::Connection;

        let dir = std::env::temp_dir().join(format!("bugar_v3_v4_mig_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join("bugar.db");

        // Seed legacy v3 bridge_tokens table without account_id / account_name
        {
            let conn = Connection::open(&db_path).expect("Gagal membuat DB v3");
            conn.execute_batch(
                "PRAGMA user_version = 3;
                CREATE TABLE bridge_tokens (
                    id TEXT PRIMARY KEY,
                    label TEXT NOT NULL,
                    token_hash TEXT UNIQUE NOT NULL,
                    scopes TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    last_used_at INTEGER,
                    revoked_at INTEGER
                );
                INSERT INTO bridge_tokens (id, label, token_hash, scopes, created_at)
                VALUES ('bt-legacy', 'Token Lama', 'hash_legacy_001', '[\"read\",\"write\"]', 1000);",
            )
            .expect("Gagal seed bridge_tokens v3");
        }

        let db = Database::open(&db_path).expect("Gagal migrasi v3 -> v4");
        let tokens = db.list_bridge_tokens().expect("Gagal membaca bridge_tokens setelah migrasi");
        assert_eq!(tokens.len(), 1);
        assert_eq!(tokens[0].id, "bt-legacy");
        assert_eq!(tokens[0].label, "Token Lama");
        assert_eq!(tokens[0].account_id, "");
        assert_eq!(tokens[0].account_name, "");

        let backups: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().starts_with("bugar.db.bak-"))
            .collect();
        assert!(!backups.is_empty(), "Backup otomatis .bak-* harus dibuat sebelum migrasi v3 -> v4");

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[tokio::test]
    async fn test_bridge_multi_profile_strict_isolation_and_health() {
        use axum::{
            body::{to_bytes, Bytes},
            extract::{Query, State},
            http::{HeaderMap, HeaderValue, StatusCode},
            response::Response,
        };
        use bugar::api::AppState;
        use bugar::bridge::{
            bridge_health_handler, bridge_logs_handler, bridge_summary_handler,
            create_token_handler, hash_bridge_token, list_tokens_handler, SummaryQuery,
        };
        use bugar::db::Database;
        use bugar::models::{SyncPayload, UserProfile};

        async fn read_json(resp: Response) -> (StatusCode, serde_json::Value) {
            let status = resp.status();
            let bytes = to_bytes(resp.into_body(), 1024 * 1024).await.unwrap();
            let val: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
            (status, val)
        }

        let base = std::env::temp_dir().join(format!("bugar_bridge_iso_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        std::fs::create_dir_all(&base).unwrap();
        let db_path = base.join("bugar.db");
        let hdd_dir = base.join("hdd");

        let mut db = Database::open(&db_path).expect("Gagal buka DB uji");
        let now = chrono::Utc::now().timestamp_millis();

        let mut p_ayah = UserProfile::default();
        p_ayah.id = "usr-ayah".to_string();
        p_ayah.name = "Ayah".to_string();
        p_ayah.updated_at = now;
        db.apply_sync_payload(&SyncPayload {
            profile: Some(p_ayah),
            ..Default::default()
        })
        .unwrap();

        let mut p_ibu = UserProfile::default();
        p_ibu.id = "usr-ibu".to_string();
        p_ibu.name = "Ibu".to_string();
        p_ibu.updated_at = now + 1;
        db.apply_sync_payload(&SyncPayload {
            profile: Some(p_ibu),
            ..Default::default()
        })
        .unwrap();

        // Also insert a legacy unbound token to verify rejection when >1 profile exists
        db.create_bridge_token(
            "bt-legacy",
            "Legacy Unbound",
            &hash_bridge_token("bhb_legacy_token"),
            &["read".to_string(), "write".to_string()],
            "",
            "",
            now,
        )
        .unwrap();

        // And a bound token whose profile does not exist to verify 404
        db.create_bridge_token(
            "bt-orphan",
            "Orphan",
            &hash_bridge_token("bhb_orphan_token"),
            &["read".to_string(), "write".to_string()],
            "usr-missing",
            "Hilang",
            now,
        )
        .unwrap();

        let state = AppState::new_with_secret(db, hdd_dir.to_str().unwrap(), "test-secret".to_string());
        let empty_headers = HeaderMap::new();

        // Create Token A for Ayah and Token B for Ibu
        let (st_a, body_a) = read_json(
            create_token_handler(
                State(state.clone()),
                empty_headers.clone(),
                Bytes::from(r#"{"label":"Hall Ayah","scopes":["read","write"],"account_id":"usr-ayah"}"#),
            )
            .await,
        )
        .await;
        assert_eq!(st_a, StatusCode::CREATED);
        assert_eq!(body_a["account_id"], "usr-ayah");
        assert_eq!(body_a["account_name"], "Ayah");
        let tok_ayah = body_a["token"].as_str().unwrap().to_string();

        let (st_b, body_b) = read_json(
            create_token_handler(
                State(state.clone()),
                empty_headers.clone(),
                Bytes::from(r#"{"label":"Hall Ibu","scopes":["read","write"],"account_id":"usr-ibu"}"#),
            )
            .await,
        )
        .await;
        assert_eq!(st_b, StatusCode::CREATED);
        assert_eq!(body_b["account_id"], "usr-ibu");
        assert_eq!(body_b["account_name"], "Ibu");
        let tok_ibu = body_b["token"].as_str().unwrap().to_string();

        // GET /tokens returns account_id, account_name, and profiles without secrets
        let (st_list, list_json) = read_json(
            list_tokens_handler(State(state.clone()), empty_headers.clone()).await,
        )
        .await;
        assert_eq!(st_list, StatusCode::OK);
        let list_str = list_json.to_string();
        assert!(!list_str.contains(&tok_ayah));
        assert!(!list_str.contains(&tok_ibu));
        assert!(!list_str.contains("token_hash"));
        assert_eq!(list_json["profiles"].as_array().unwrap().len(), 2);

        let mut hdr_ayah = HeaderMap::new();
        hdr_ayah.insert("x-bridge-token", HeaderValue::from_str(&tok_ayah).unwrap());
        let mut hdr_ibu = HeaderMap::new();
        hdr_ibu.insert("x-bridge-token", HeaderValue::from_str(&tok_ibu).unwrap());

        // /health returns correct account identity
        let (sh_a, ha) = read_json(bridge_health_handler(State(state.clone()), hdr_ayah.clone()).await).await;
        assert_eq!(sh_a, StatusCode::OK);
        assert_eq!(ha["account_id"], "usr-ayah");
        assert_eq!(ha["account_name"], "Ayah");

        let (sh_b, hb) = read_json(bridge_health_handler(State(state.clone()), hdr_ibu.clone()).await).await;
        assert_eq!(sh_b, StatusCode::OK);
        assert_eq!(hb["account_id"], "usr-ibu");
        assert_eq!(hb["account_name"], "Ibu");

        // Write logs for Ayah and Ibu with the SAME Idempotency-Key -> no collision
        let mut hdr_ayah_idem = hdr_ayah.clone();
        hdr_ayah_idem.insert("idempotency-key", HeaderValue::from_static("shared-key-1"));
        let mut hdr_ibu_idem = hdr_ibu.clone();
        hdr_ibu_idem.insert("idempotency-key", HeaderValue::from_static("shared-key-1"));

        let (wl_a, wa) = read_json(
            bridge_logs_handler(
                State(state.clone()),
                hdr_ayah_idem.clone(),
                Bytes::from(r#"{"date":"2027-01-02","food_logs":[{"food_name":"Nasi Goreng Ayah","calories":450}],"daily_habit_logs":[{"water_ml":600}]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(wl_a, StatusCode::CREATED);
        assert_eq!(wa["account_id"], "usr-ayah");
        assert_eq!(wa["idempotent_replay"], false);

        let (wl_b, wb) = read_json(
            bridge_logs_handler(
                State(state.clone()),
                hdr_ibu_idem,
                Bytes::from(r#"{"date":"2027-01-02","food_logs":[{"food_name":"Bubur Ibu","calories":280}],"daily_habit_logs":[{"water_ml":400}]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(wl_b, StatusCode::CREATED);
        assert_eq!(wb["account_id"], "usr-ibu");
        assert_eq!(wb["idempotent_replay"], false);

        // Replay Ayah with same key -> 200 idempotent_replay: true
        let (wl_a2, wa2) = read_json(
            bridge_logs_handler(
                State(state.clone()),
                hdr_ayah_idem,
                Bytes::from(r#"{"date":"2027-01-02","food_logs":[{"food_name":"Nasi Goreng Ayah","calories":450}],"daily_habit_logs":[{"water_ml":600}]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(wl_a2, StatusCode::OK);
        assert_eq!(wa2["idempotent_replay"], true);

        // /summary strictly isolates Ayah and Ibu
        let (ss_a, sa) = read_json(
            bridge_summary_handler(
                State(state.clone()),
                Query(SummaryQuery { date: Some("2027-01-02".to_string()) }),
                hdr_ayah,
            )
            .await,
        )
        .await;
        assert_eq!(ss_a, StatusCode::OK);
        assert_eq!(sa["account_id"], "usr-ayah");
        assert_eq!(sa["account_name"], "Ayah");
        assert_eq!(sa["nutrition"]["count"], 1);
        assert_eq!(sa["nutrition"]["food_logs"][0]["food_name"], "Nasi Goreng Ayah");
        assert_eq!(sa["daily_habit"]["water_ml"], 600.0);

        let (ss_b, sb) = read_json(
            bridge_summary_handler(
                State(state.clone()),
                Query(SummaryQuery { date: Some("2027-01-02".to_string()) }),
                hdr_ibu,
            )
            .await,
        )
        .await;
        assert_eq!(ss_b, StatusCode::OK);
        assert_eq!(sb["account_id"], "usr-ibu");
        assert_eq!(sb["account_name"], "Ibu");
        assert_eq!(sb["nutrition"]["count"], 1);
        assert_eq!(sb["nutrition"]["food_logs"][0]["food_name"], "Bubur Ibu");
        assert_eq!(sb["daily_habit"]["water_ml"], 400.0);

        // Legacy unbound token rejected when >1 profile exists
        let mut hdr_legacy = HeaderMap::new();
        hdr_legacy.insert("x-bridge-token", HeaderValue::from_static("bhb_legacy_token"));
        let (st_leg, leg_json) = read_json(bridge_health_handler(State(state.clone()), hdr_legacy).await).await;
        assert_eq!(st_leg, StatusCode::UNAUTHORIZED);
        assert_eq!(leg_json["error_code"], "INVALID_TOKEN");

        // Orphan bound token returns 404 NOT_FOUND on /health, /summary, and /logs
        let mut hdr_orphan = HeaderMap::new();
        hdr_orphan.insert("x-bridge-token", HeaderValue::from_static("bhb_orphan_token"));
        let (st_o1, o1) = read_json(bridge_health_handler(State(state.clone()), hdr_orphan.clone()).await).await;
        assert_eq!(st_o1, StatusCode::NOT_FOUND);
        assert_eq!(o1["error_code"], "NOT_FOUND");
        let (st_o2, _) = read_json(
            bridge_summary_handler(
                State(state.clone()),
                Query(SummaryQuery { date: Some("2027-01-02".to_string()) }),
                hdr_orphan.clone(),
            )
            .await,
        )
        .await;
        assert_eq!(st_o2, StatusCode::NOT_FOUND);
        let (st_o3, _) = read_json(
            bridge_logs_handler(
                State(state.clone()),
                hdr_orphan,
                Bytes::from(r#"{"date":"2027-01-02","daily_habit_logs":[{"water_ml":250}]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(st_o3, StatusCode::NOT_FOUND);

        let _ = std::fs::remove_dir_all(&base);
    }

    #[tokio::test]
    async fn test_v019_master_bridge_and_app_admin() {
        use axum::{
            body::to_bytes,
            extract::{Path, Query, State},
            http::{header, HeaderMap, HeaderValue, StatusCode},
            response::Response,
        };
        use bugar::api::AppState;
        use bugar::app_admin::{
            app_admin_link_handler, app_admin_login_handler, app_admin_status_handler,
            AppAdminCredsRequest,
        };
        use bugar::bridge::{
            bridge_health_handler, bridge_logs_handler, bridge_summary_handler,
            bridge_users_handler, bridge_verify_user_handler, create_master_bridge_token,
            create_token_handler, revoke_token_handler, SummaryQuery,
        };
        use bugar::db::Database;
        use serde_json::Value;

        async fn read_json(resp: Response) -> (StatusCode, Value) {
            let status = resp.status();
            let bytes: axum::body::Bytes = to_bytes(resp.into_body(), 1024 * 1024).await.unwrap();
            let val: Value = serde_json::from_slice(&bytes).unwrap_or_else(|_| Value::Null);
            (status, val)
        }

        let base = std::env::temp_dir().join(format!("bugar_v019_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        std::fs::create_dir_all(&base).unwrap();
        let db_path = base.join("bugar.db");
        let hdd_dir = base.join("hdd");

        let db = Database::open(&db_path).expect("Gagal buka DB");
        let pw_a = AppState::hash_password("passA123");
        let pw_b = AppState::hash_password("passB123");
        let acc_a = db.create_account("ayah", &pw_a, "Ayah").unwrap();
        let acc_b = db.create_account("ibu", &pw_b, "Ibu").unwrap();
        let tok_user_a = db.create_session(&acc_a.id).unwrap();

        // Setup standalone App Admin + max_app_admins = 1
        let adm_hash = AppState::hash_password("admPass99");
        db.set_max_app_admins(1).unwrap();
        db.upsert_app_admin("admin_bugar", &adm_hash, "Admin Utama").unwrap();

        // Create Master Bridge Token via CLI helper
        let (master_id, master_raw) = create_master_bridge_token(&db, "Bumiayu Hall").unwrap();
        let state = AppState::new_with_secret(db, hdd_dir.to_str().unwrap(), "secret-v019".to_string());

        // 1. HTTP POST /api/bridge/v1/tokens requesting "admin" must be rejected 403
        let mut hdr_user_a = HeaderMap::new();
        hdr_user_a.insert(
            header::AUTHORIZATION,
            HeaderValue::from_str(&format!("Bearer {}", tok_user_a)).unwrap(),
        );
        let (st_adm_http2, adm_http_json2) = read_json(
            create_token_handler(
                State(state.clone()),
                hdr_user_a.clone(),
                axum::body::Bytes::from(r#"{"label":"Illegal","scopes":["read","write","admin"]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(st_adm_http2, StatusCode::FORBIDDEN);
        assert_eq!(adm_http_json2["error_code"], "INSUFFICIENT_SCOPE");

        // 2. Non-admin personal user cannot revoke Master token (403)
        let (st_rev_deny, _) = read_json(
            revoke_token_handler(State(state.clone()), Path(master_id.clone()), hdr_user_a.clone()).await,
        )
        .await;
        assert_eq!(st_rev_deny, StatusCode::FORBIDDEN);

        // 3. Standalone App Admin login works and links personal badge respecting max=1 slot
        let (st_login, login_json) = read_json(
            app_admin_login_handler(
                State(state.clone()),
                axum::Json(AppAdminCredsRequest {
                    username: "admin_bugar".to_string(),
                    password: "admPass99".to_string(),
                }),
            )
            .await,
        )
        .await;
        assert_eq!(st_login, StatusCode::OK);
        let adm_tok = login_json["token"].as_str().unwrap().to_string();

        let (st_link_a, link_a) = read_json(
            app_admin_link_handler(
                State(state.clone()),
                hdr_user_a.clone(),
                axum::Json(AppAdminCredsRequest {
                    username: "admin_bugar".to_string(),
                    password: "admPass99".to_string(),
                }),
            )
            .await,
        )
        .await;
        assert_eq!(st_link_a, StatusCode::OK);
        assert_eq!(link_a["is_app_admin"], true);

        // Second personal user blocked because max_app_admins = 1
        let tok_user_b = state.db.lock().unwrap().create_session(&acc_b.id).unwrap();
        let mut hdr_user_b = HeaderMap::new();
        hdr_user_b.insert(
            header::AUTHORIZATION,
            HeaderValue::from_str(&format!("Bearer {}", tok_user_b)).unwrap(),
        );
        let (st_link_b, link_b) = read_json(
            app_admin_link_handler(
                State(state.clone()),
                hdr_user_b,
                axum::Json(AppAdminCredsRequest {
                    username: "admin_bugar".to_string(),
                    password: "admPass99".to_string(),
                }),
            )
            .await,
        )
        .await;
        assert_eq!(st_link_b, StatusCode::CONFLICT);
        assert_eq!(link_b["error_code"], "SLOT_FULL");

        // App Admin status reports 1/1 slots
        let mut hdr_adm = HeaderMap::new();
        hdr_adm.insert(
            header::AUTHORIZATION,
            HeaderValue::from_str(&format!("Bearer {}", adm_tok)).unwrap(),
        );
        let (st_stat, stat_json) =
            read_json(app_admin_status_handler(State(state.clone()), hdr_adm).await).await;
        assert_eq!(st_stat, StatusCode::OK);
        assert_eq!(stat_json["used_slots"], 1);
        assert_eq!(stat_json["max_app_admins"], 1);

        // 4. Master Bridge health, /users, and /users/verify
        let mut hdr_master = HeaderMap::new();
        hdr_master.insert("x-bridge-token", HeaderValue::from_str(&master_raw).unwrap());

        let (sh, hj) = read_json(bridge_health_handler(State(state.clone()), hdr_master.clone()).await).await;
        assert_eq!(sh, StatusCode::OK);
        assert_eq!(hj["is_master"], true);
        assert_eq!(hj["users_count"], 2);

        let (su, uj) = read_json(bridge_users_handler(State(state.clone()), hdr_master.clone()).await).await;
        assert_eq!(su, StatusCode::OK);
        assert_eq!(uj["users"].as_array().unwrap().len(), 2);

        let (sv_ok, vj_ok) = read_json(
            bridge_verify_user_handler(
                State(state.clone()),
                hdr_master.clone(),
                axum::body::Bytes::from(r#"{"username":"ayah","password":"passA123"}"#),
            )
            .await,
        )
        .await;
        assert_eq!(sv_ok, StatusCode::OK);
        assert_eq!(vj_ok["user"]["id"], acc_a.id);
        assert_eq!(vj_ok["user"]["is_app_admin"], true);

        let (sv_bad, _) = read_json(
            bridge_verify_user_handler(
                State(state.clone()),
                hdr_master.clone(),
                axum::body::Bytes::from(r#"{"username":"ayah","password":"wrong"}"#),
            )
            .await,
        )
        .await;
        assert_eq!(sv_bad, StatusCode::UNAUTHORIZED);

        // 5. Master Bridge requires X-Bridge-Account-Id (400 if missing, 404 if unknown)
        let (sl_miss, _) = read_json(
            bridge_logs_handler(
                State(state.clone()),
                hdr_master.clone(),
                axum::body::Bytes::from(r#"{"date":"2027-01-02","daily_habit_logs":[{"water_ml":300}]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(sl_miss, StatusCode::BAD_REQUEST);

        let mut hdr_unknown = hdr_master.clone();
        hdr_unknown.insert("x-bridge-account-id", HeaderValue::from_static("does-not-exist"));
        let (sl_404, _) = read_json(
            bridge_logs_handler(
                State(state.clone()),
                hdr_unknown,
                axum::body::Bytes::from(r#"{"date":"2027-01-02","daily_habit_logs":[{"water_ml":300}]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(sl_404, StatusCode::NOT_FOUND);

        // 6. Master Bridge writes strictly isolated per X-Bridge-Account-Id
        let mut hdr_m_a = hdr_master.clone();
        hdr_m_a.insert("x-bridge-account-id", HeaderValue::from_str(&acc_a.id).unwrap());
        let mut hdr_m_b = hdr_master.clone();
        hdr_m_b.insert("x-bridge-account-id", HeaderValue::from_str(&acc_b.id).unwrap());

        let (sla, _) = read_json(
            bridge_logs_handler(
                State(state.clone()),
                hdr_m_a.clone(),
                axum::body::Bytes::from(r#"{"date":"2027-01-02","daily_habit_logs":[{"water_ml":250}]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(sla, StatusCode::CREATED);

        let (slb, _) = read_json(
            bridge_logs_handler(
                State(state.clone()),
                hdr_m_b.clone(),
                axum::body::Bytes::from(r#"{"date":"2027-01-02","daily_habit_logs":[{"water_ml":600}]}"#),
            )
            .await,
        )
        .await;
        assert_eq!(slb, StatusCode::CREATED);

        let (ssa, sja) = read_json(
            bridge_summary_handler(
                State(state.clone()),
                Query(SummaryQuery { date: Some("2027-01-02".to_string()) }),
                hdr_m_a,
            )
            .await,
        )
        .await;
        assert_eq!(ssa, StatusCode::OK);
        assert_eq!(sja["daily_habit"]["water_ml"], 250.0);

        let (ssb, sjb) = read_json(
            bridge_summary_handler(
                State(state.clone()),
                Query(SummaryQuery { date: Some("2027-01-02".to_string()) }),
                hdr_m_b,
            )
            .await,
        )
        .await;
        assert_eq!(ssb, StatusCode::OK);
        assert_eq!(sjb["daily_habit"]["water_ml"], 600.0);

        let _ = std::fs::remove_dir_all(&base);
    }
}
