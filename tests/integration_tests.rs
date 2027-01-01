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
        db.create_bridge_token("bt-1", "Bumiayu Hall", &hash, &["read".to_string()], now)
            .expect("Gagal simpan token");

        let listed = db.list_bridge_tokens().expect("Gagal list token");
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].1, "Bumiayu Hall");
        assert_eq!(listed[0].2, vec!["read".to_string()]);
        assert!(listed[0].5.is_none());

        let active = db.list_active_bridge_token_hashes().expect("Gagal list hash aktif");
        assert_eq!(active.len(), 1);
        assert_eq!(active[0].1, hash);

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
}
