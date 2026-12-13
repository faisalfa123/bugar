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
}
