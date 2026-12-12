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
}
