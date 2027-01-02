use rusqlite::{params, Connection, Result, Transaction};
use std::path::{Path, PathBuf};
use crate::models::*;

const CURRENT_SCHEMA_VERSION: i32 = 5;

#[derive(Debug, Clone)]
pub struct BridgeTokenRecord {
    pub id: String,
    pub label: String,
    pub scopes: Vec<String>,
    pub account_id: String,
    pub account_name: String,
    pub created_at: i64,
    pub last_used_at: Option<i64>,
    pub revoked_at: Option<i64>,
}

#[derive(Debug, Clone)]
pub struct ActiveBridgeTokenHash {
    pub id: String,
    pub token_hash: String,
    pub scopes: Vec<String>,
    pub account_id: String,
    pub account_name: String,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct ProfileIdentity {
    pub id: String,
    pub name: String,
    pub username: Option<String>,
}

pub struct Database {
    conn: Connection,
}

impl Database {
    pub fn open<P: AsRef<Path>>(path: P) -> Result<Self> {
        let p = path.as_ref();
        if let Some(parent) = p.parent() {
            if !parent.as_os_str().is_empty() {
                let _ = std::fs::create_dir_all(parent);
            }
        }
        let existing_non_empty = p.exists()
            && std::fs::metadata(p)
                .map(|m| m.is_file() && m.len() > 0)
                .unwrap_or(false);

        let conn = Connection::open(p)?;

        // ODROID-C2 & Flash Storage Optimizations (RAM 2GB, eMMC/MicroSD protection)
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA temp_store = MEMORY;
             PRAGMA cache_size = -2000;
             PRAGMA busy_timeout = 5000;
             PRAGMA foreign_keys = ON;"
        )?;

        let current_version: i32 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap_or(0);

        if existing_non_empty && current_version < CURRENT_SCHEMA_VERSION {
            let _ = conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
            if let Some(bak_path) = Self::backup_database_file(p) {
                println!(
                    "🛟 Backup otomatis sebelum migrasi schema (v{} -> v{}): {}",
                    current_version,
                    CURRENT_SCHEMA_VERSION,
                    bak_path.display()
                );
            }
        }

        let db = Database { conn };
        db.init_schema()?;
        let _ = db
            .conn
            .execute_batch(&format!("PRAGMA user_version = {};", CURRENT_SCHEMA_VERSION));
        Ok(db)
    }

    fn backup_database_file(path: &Path) -> Option<PathBuf> {
        let file_name = path.file_name()?.to_string_lossy();
        let parent = match path.parent() {
            Some(dir) if !dir.as_os_str().is_empty() => dir,
            _ => Path::new("."),
        };

        let ts = chrono::Utc::now().format("%Y%m%d_%H%M%S");
        let backup_name = format!("{}.bak-{}", file_name, ts);
        let backup_path = parent.join(&backup_name);
        if std::fs::copy(path, &backup_path).is_err() {
            return None;
        }

        // Retain at most the 5 most recent backups for this database file
        let prefix = format!("{}.bak-", file_name);
        if let Ok(entries) = std::fs::read_dir(parent) {
            let mut backups: Vec<PathBuf> = entries
                .flatten()
                .map(|e| e.path())
                .filter(|bp| {
                    bp.file_name()
                        .and_then(|n| n.to_str())
                        .map(|n| n.starts_with(&prefix))
                        .unwrap_or(false)
                })
                .collect();
            backups.sort();
            if backups.len() > 5 {
                let to_remove = backups.len() - 5;
                for old in backups.into_iter().take(to_remove) {
                    let _ = std::fs::remove_file(old);
                }
            }
        }

        Some(backup_path)
    }

    fn init_schema(&self) -> Result<()> {
        self.conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS user_profiles (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                age INTEGER NOT NULL,
                gender TEXT NOT NULL,
                height_cm REAL NOT NULL,
                weight_kg REAL NOT NULL,
                activity_level REAL NOT NULL,
                goal TEXT NOT NULL,
                target_calories REAL NOT NULL,
                target_protein_g REAL NOT NULL,
                target_carbs_g REAL NOT NULL,
                target_fat_g REAL NOT NULL,
                target_water_ml REAL NOT NULL,
                updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS food_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                date TEXT NOT NULL,
                meal_type TEXT NOT NULL,
                food_name TEXT NOT NULL,
                serving_count REAL NOT NULL,
                serving_unit TEXT NOT NULL,
                calories REAL NOT NULL,
                protein_g REAL NOT NULL,
                carbs_g REAL NOT NULL,
                fat_g REAL NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_food_logs_date ON food_logs(date);
            CREATE INDEX IF NOT EXISTS idx_food_logs_user ON food_logs(user_id);

            CREATE TABLE IF NOT EXISTS workout_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                date TEXT NOT NULL,
                routine_name TEXT NOT NULL,
                exercises_json TEXT NOT NULL,
                duration_minutes INTEGER NOT NULL,
                total_volume_kg REAL NOT NULL,
                notes TEXT,
                is_pr INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_workout_logs_date ON workout_logs(date);

            CREATE TABLE IF NOT EXISTS cardio_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                date TEXT NOT NULL,
                activity_type TEXT NOT NULL,
                distance_km REAL NOT NULL,
                duration_minutes REAL NOT NULL,
                pace_min_km REAL NOT NULL,
                avg_speed_kmh REAL NOT NULL,
                calories_burned REAL NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_cardio_logs_date ON cardio_logs(date);

            CREATE TABLE IF NOT EXISTS fat_burner_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                date TEXT NOT NULL,
                program_id TEXT NOT NULL,
                program_name TEXT NOT NULL,
                duration_seconds INTEGER NOT NULL,
                calories_burned REAL NOT NULL,
                completed INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_fat_burner_logs_date ON fat_burner_logs(date);

            CREATE TABLE IF NOT EXISTS body_metric_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                date TEXT NOT NULL,
                weight_kg REAL NOT NULL,
                neck_cm REAL,
                waist_cm REAL,
                hip_cm REAL,
                bmi REAL NOT NULL,
                body_fat_pct REAL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_body_metric_logs_date ON body_metric_logs(date);

            CREATE TABLE IF NOT EXISTS daily_habit_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                date TEXT NOT NULL,
                water_ml REAL NOT NULL,
                sleep_minutes INTEGER NOT NULL,
                sleep_quality INTEGER NOT NULL,
                steps INTEGER NOT NULL,
                is_rest_day INTEGER NOT NULL DEFAULT 0,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_daily_habit_logs_date ON daily_habit_logs(date);

            CREATE TABLE IF NOT EXISTS accounts (
                id TEXT PRIMARY KEY,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                display_name TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_accounts_username ON accounts(username);

            CREATE TABLE IF NOT EXISTS auth_sessions (
                token TEXT PRIMARY KEY,
                account_id TEXT NOT NULL,
                expires_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_sessions_token ON auth_sessions(token);

            CREATE TABLE IF NOT EXISTS health_connect_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                source TEXT NOT NULL,
                date TEXT NOT NULL,
                steps INTEGER,
                active_calories REAL,
                heart_rate_avg INTEGER,
                sleep_minutes INTEGER,
                distance_km REAL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_health_connect_user_date ON health_connect_logs(user_id, date);

            CREATE TABLE IF NOT EXISTS bridge_tokens (
                id TEXT PRIMARY KEY,
                label TEXT NOT NULL,
                token_hash TEXT UNIQUE NOT NULL,
                scopes TEXT NOT NULL,
                account_id TEXT NOT NULL DEFAULT '',
                account_name TEXT NOT NULL DEFAULT '',
                created_at INTEGER NOT NULL,
                last_used_at INTEGER,
                revoked_at INTEGER
            );
            CREATE INDEX IF NOT EXISTS idx_bridge_tokens_hash ON bridge_tokens(token_hash);

            CREATE TABLE IF NOT EXISTS bridge_idempotency (
                key TEXT PRIMARY KEY,
                endpoint TEXT NOT NULL,
                status_code INTEGER NOT NULL,
                response_json TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_bridge_idempotency_created ON bridge_idempotency(created_at);"
        )?;

        // Safe idempotent migration for older SQLite databases without is_rest_day
        let has_is_rest_day = {
            let mut stmt = self.conn.prepare("PRAGMA table_info(daily_habit_logs)")?;
            let cols = stmt.query_map([], |row| row.get::<_, String>(1))?;
            let mut found = false;
            for col in cols {
                if col? == "is_rest_day" {
                    found = true;
                    break;
                }
            }
            found
        };
        if !has_is_rest_day {
            self.conn.execute(
                "ALTER TABLE daily_habit_logs ADD COLUMN is_rest_day INTEGER NOT NULL DEFAULT 0;",
                [],
            )?;
        }

        // Safe idempotent migration for v0.1.7 bridge_tokens without account_id / account_name
        let (has_bridge_account_id, has_bridge_account_name) = {
            let mut stmt = self.conn.prepare("PRAGMA table_info(bridge_tokens)")?;
            let cols = stmt.query_map([], |row| row.get::<_, String>(1))?;
            let mut found_id = false;
            let mut found_name = false;
            for col in cols {
                let name = col?;
                if name == "account_id" {
                    found_id = true;
                } else if name == "account_name" {
                    found_name = true;
                }
            }
            (found_id, found_name)
        };
        if !has_bridge_account_id {
            self.conn.execute(
                "ALTER TABLE bridge_tokens ADD COLUMN account_id TEXT NOT NULL DEFAULT '';",
                [],
            )?;
        }
        if !has_bridge_account_name {
            self.conn.execute(
                "ALTER TABLE bridge_tokens ADD COLUMN account_name TEXT NOT NULL DEFAULT '';",
                [],
            )?;
        }
        self.conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_bridge_tokens_account ON bridge_tokens(account_id);",
            [],
        )?;

        self.conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            INSERT OR IGNORE INTO app_settings (key, value) VALUES ('max_app_admins', '3');

            CREATE TABLE IF NOT EXISTS app_admins (
                id TEXT PRIMARY KEY,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                display_name TEXT NOT NULL DEFAULT 'Admin Aplikasi',
                created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_admin_grants (
                user_id TEXT PRIMARY KEY,
                granted_by_admin_id TEXT NOT NULL,
                granted_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_admin_sessions (
                token TEXT PRIMARY KEY,
                admin_id TEXT NOT NULL,
                username TEXT NOT NULL,
                display_name TEXT NOT NULL,
                expires_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_app_admin_sessions_exp ON app_admin_sessions(expires_at);",
        )?;

        Ok(())
    }

    /// Transactional batch Last-Write-Wins (LWW) sync
    pub fn apply_sync_payload(&mut self, payload: &SyncPayload) -> Result<usize> {
        let tx = self.conn.transaction()?;
        let count = Self::apply_sync_payload_tx(&tx, payload)?;
        tx.commit()?;
        Ok(count)
    }

    fn apply_sync_payload_tx(tx: &Transaction<'_>, payload: &SyncPayload) -> Result<usize> {
        let mut count = 0;

        if let Some(ref p) = payload.profile {
            let mut stmt = tx.prepare(
                "INSERT INTO user_profiles (id, name, age, gender, height_cm, weight_kg, activity_level, goal, target_calories, target_protein_g, target_carbs_g, target_fat_g, target_water_ml, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
                 ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name, age = excluded.age, gender = excluded.gender,
                    height_cm = excluded.height_cm, weight_kg = excluded.weight_kg,
                    activity_level = excluded.activity_level, goal = excluded.goal,
                    target_calories = excluded.target_calories, target_protein_g = excluded.target_protein_g,
                    target_carbs_g = excluded.target_carbs_g, target_fat_g = excluded.target_fat_g,
                    target_water_ml = excluded.target_water_ml, updated_at = excluded.updated_at
                 WHERE excluded.updated_at > user_profiles.updated_at;"
            )?;
            stmt.execute(params![
                p.id, p.name, p.age, p.gender, p.height_cm, p.weight_kg,
                p.activity_level, p.goal, p.target_calories, p.target_protein_g,
                p.target_carbs_g, p.target_fat_g, p.target_water_ml, p.updated_at
            ])?;
            count += 1;
        }

        {
            let mut stmt = tx.prepare(
                "INSERT INTO food_logs (id, user_id, date, meal_type, food_name, serving_count, serving_unit, calories, protein_g, carbs_g, fat_g, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
                 ON CONFLICT(id) DO UPDATE SET
                    user_id = excluded.user_id, date = excluded.date, meal_type = excluded.meal_type,
                    food_name = excluded.food_name, serving_count = excluded.serving_count,
                    serving_unit = excluded.serving_unit, calories = excluded.calories,
                    protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, fat_g = excluded.fat_g,
                    updated_at = excluded.updated_at
                 WHERE excluded.updated_at > food_logs.updated_at;"
            )?;
            for item in &payload.food_logs {
                stmt.execute(params![
                    item.id, item.user_id, item.date, item.meal_type, item.food_name,
                    item.serving_count, item.serving_unit, item.calories, item.protein_g,
                    item.carbs_g, item.fat_g, item.updated_at
                ])?;
                count += 1;
            }
        }

        {
            let mut stmt = tx.prepare(
                "INSERT INTO workout_logs (id, user_id, date, routine_name, exercises_json, duration_minutes, total_volume_kg, notes, is_pr, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
                 ON CONFLICT(id) DO UPDATE SET
                    user_id = excluded.user_id, date = excluded.date, routine_name = excluded.routine_name,
                    exercises_json = excluded.exercises_json, duration_minutes = excluded.duration_minutes,
                    total_volume_kg = excluded.total_volume_kg, notes = excluded.notes,
                    is_pr = excluded.is_pr, updated_at = excluded.updated_at
                 WHERE excluded.updated_at > workout_logs.updated_at;"
            )?;
            for item in &payload.workout_logs {
                let exercises_json = serde_json::to_string(&item.exercises).unwrap_or_else(|_| "[]".to_string());
                stmt.execute(params![
                    item.id, item.user_id, item.date, item.routine_name, exercises_json,
                    item.duration_minutes, item.total_volume_kg, item.notes,
                    if item.is_pr { 1 } else { 0 }, item.updated_at
                ])?;
                count += 1;
            }
        }

        {
            let mut stmt = tx.prepare(
                "INSERT INTO cardio_logs (id, user_id, date, activity_type, distance_km, duration_minutes, pace_min_km, avg_speed_kmh, calories_burned, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
                 ON CONFLICT(id) DO UPDATE SET
                    user_id = excluded.user_id, date = excluded.date, activity_type = excluded.activity_type,
                    distance_km = excluded.distance_km, duration_minutes = excluded.duration_minutes,
                    pace_min_km = excluded.pace_min_km, avg_speed_kmh = excluded.avg_speed_kmh,
                    calories_burned = excluded.calories_burned, updated_at = excluded.updated_at
                 WHERE excluded.updated_at > cardio_logs.updated_at;"
            )?;
            for item in &payload.cardio_logs {
                stmt.execute(params![
                    item.id, item.user_id, item.date, item.activity_type,
                    item.distance_km, item.duration_minutes, item.pace_min_km,
                    item.avg_speed_kmh, item.calories_burned, item.updated_at
                ])?;
                count += 1;
            }
        }

        {
            let mut stmt = tx.prepare(
                "INSERT INTO fat_burner_logs (id, user_id, date, program_id, program_name, duration_seconds, calories_burned, completed, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                 ON CONFLICT(id) DO UPDATE SET
                    user_id = excluded.user_id, date = excluded.date, program_id = excluded.program_id,
                    program_name = excluded.program_name, duration_seconds = excluded.duration_seconds,
                    calories_burned = excluded.calories_burned, completed = excluded.completed,
                    updated_at = excluded.updated_at
                 WHERE excluded.updated_at > fat_burner_logs.updated_at;"
            )?;
            for item in &payload.fat_burner_logs {
                stmt.execute(params![
                    item.id, item.user_id, item.date, item.program_id, item.program_name,
                    item.duration_seconds, item.calories_burned,
                    if item.completed { 1 } else { 0 }, item.updated_at
                ])?;
                count += 1;
            }
        }

        {
            let mut stmt = tx.prepare(
                "INSERT INTO body_metric_logs (id, user_id, date, weight_kg, neck_cm, waist_cm, hip_cm, bmi, body_fat_pct, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
                 ON CONFLICT(id) DO UPDATE SET
                    user_id = excluded.user_id, date = excluded.date, weight_kg = excluded.weight_kg,
                    neck_cm = excluded.neck_cm, waist_cm = excluded.waist_cm, hip_cm = excluded.hip_cm,
                    bmi = excluded.bmi, body_fat_pct = excluded.body_fat_pct, updated_at = excluded.updated_at
                 WHERE excluded.updated_at > body_metric_logs.updated_at;"
            )?;
            for item in &payload.body_metric_logs {
                stmt.execute(params![
                    item.id, item.user_id, item.date, item.weight_kg, item.neck_cm,
                    item.waist_cm, item.hip_cm, item.bmi, item.body_fat_pct, item.updated_at
                ])?;
                count += 1;
            }
        }

        {
            let mut stmt = tx.prepare(
                "INSERT INTO daily_habit_logs (id, user_id, date, water_ml, sleep_minutes, sleep_quality, steps, is_rest_day, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                 ON CONFLICT(id) DO UPDATE SET
                    user_id = excluded.user_id, date = excluded.date, water_ml = excluded.water_ml,
                    sleep_minutes = excluded.sleep_minutes, sleep_quality = excluded.sleep_quality,
                    steps = excluded.steps, is_rest_day = excluded.is_rest_day, updated_at = excluded.updated_at
                 WHERE excluded.updated_at > daily_habit_logs.updated_at;"
            )?;
            for item in &payload.daily_habit_logs {
                stmt.execute(params![
                    item.id, item.user_id, item.date, item.water_ml, item.sleep_minutes,
                    item.sleep_quality, item.steps, if item.is_rest_day { 1 } else { 0 }, item.updated_at
                ])?;
                count += 1;
            }
        }

        Ok(count)
    }

    /// Clean overwrite user fitness tables atomically within a single transaction.
    /// Never deletes `accounts` or `auth_sessions`.
    pub fn replace_full_snapshot(&mut self, payload: &SyncPayload) -> Result<usize> {
        let tx = self.conn.transaction()?;
        tx.execute_batch(
            "DELETE FROM user_profiles;
             DELETE FROM food_logs;
             DELETE FROM workout_logs;
             DELETE FROM cardio_logs;
             DELETE FROM fat_burner_logs;
             DELETE FROM body_metric_logs;
             DELETE FROM daily_habit_logs;"
        )?;
        let count = Self::apply_sync_payload_tx(&tx, payload)?;
        tx.commit()?;
        Ok(count)
    }

    /// Retrieve complete snapshot of user data
    pub fn get_full_snapshot(&self) -> Result<SyncPayload> {
        let mut payload = SyncPayload {
            client_timestamp: chrono::Utc::now().timestamp_millis(),
            ..Default::default()
        };

        // User Profile
        {
            let mut stmt = self.conn.prepare("SELECT id, name, age, gender, height_cm, weight_kg, activity_level, goal, target_calories, target_protein_g, target_carbs_g, target_fat_g, target_water_ml, updated_at FROM user_profiles LIMIT 1")?;
            let mut rows = stmt.query([])?;
            if let Some(row) = rows.next()? {
                payload.profile = Some(UserProfile {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    age: row.get(2)?,
                    gender: row.get(3)?,
                    height_cm: row.get(4)?,
                    weight_kg: row.get(5)?,
                    activity_level: row.get(6)?,
                    goal: row.get(7)?,
                    target_calories: row.get(8)?,
                    target_protein_g: row.get(9)?,
                    target_carbs_g: row.get(10)?,
                    target_fat_g: row.get(11)?,
                    target_water_ml: row.get(12)?,
                    updated_at: row.get(13)?,
                });
            }
        }

        // Food logs
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, meal_type, food_name, serving_count, serving_unit, calories, protein_g, carbs_g, fat_g, updated_at FROM food_logs ORDER BY date DESC, updated_at DESC")?;
            let rows = stmt.query_map([], |row| {
                Ok(FoodLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    meal_type: row.get(3)?,
                    food_name: row.get(4)?,
                    serving_count: row.get(5)?,
                    serving_unit: row.get(6)?,
                    calories: row.get(7)?,
                    protein_g: row.get(8)?,
                    carbs_g: row.get(9)?,
                    fat_g: row.get(10)?,
                    updated_at: row.get(11)?,
                })
            })?;
            for item in rows {
                payload.food_logs.push(item?);
            }
        }

        // Workout logs
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, routine_name, exercises_json, duration_minutes, total_volume_kg, notes, is_pr, updated_at FROM workout_logs ORDER BY date DESC")?;
            let rows = stmt.query_map([], |row| {
                let json_str: String = row.get(4)?;
                let exercises: Vec<ExerciseItem> = serde_json::from_str(&json_str).unwrap_or_default();
                let is_pr_val: i64 = row.get(8)?;
                Ok(WorkoutLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    routine_name: row.get(3)?,
                    exercises,
                    duration_minutes: row.get(5)?,
                    total_volume_kg: row.get(6)?,
                    notes: row.get(7)?,
                    is_pr: is_pr_val != 0,
                    updated_at: row.get(9)?,
                })
            })?;
            for item in rows {
                payload.workout_logs.push(item?);
            }
        }

        // Cardio logs
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, activity_type, distance_km, duration_minutes, pace_min_km, avg_speed_kmh, calories_burned, updated_at FROM cardio_logs ORDER BY date DESC")?;
            let rows = stmt.query_map([], |row| {
                Ok(CardioLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    activity_type: row.get(3)?,
                    distance_km: row.get(4)?,
                    duration_minutes: row.get(5)?,
                    pace_min_km: row.get(6)?,
                    avg_speed_kmh: row.get(7)?,
                    calories_burned: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            })?;
            for item in rows {
                payload.cardio_logs.push(item?);
            }
        }

        // Fat burner logs
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, program_id, program_name, duration_seconds, calories_burned, completed, updated_at FROM fat_burner_logs ORDER BY date DESC")?;
            let rows = stmt.query_map([], |row| {
                let comp_val: i64 = row.get(7)?;
                Ok(FatBurnerLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    program_id: row.get(3)?,
                    program_name: row.get(4)?,
                    duration_seconds: row.get(5)?,
                    calories_burned: row.get(6)?,
                    completed: comp_val != 0,
                    updated_at: row.get(8)?,
                })
            })?;
            for item in rows {
                payload.fat_burner_logs.push(item?);
            }
        }

        // Body metric logs
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, weight_kg, neck_cm, waist_cm, hip_cm, bmi, body_fat_pct, updated_at FROM body_metric_logs ORDER BY date DESC")?;
            let rows = stmt.query_map([], |row| {
                Ok(BodyMetricLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    weight_kg: row.get(3)?,
                    neck_cm: row.get(4)?,
                    waist_cm: row.get(5)?,
                    hip_cm: row.get(6)?,
                    bmi: row.get(7)?,
                    body_fat_pct: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            })?;
            for item in rows {
                payload.body_metric_logs.push(item?);
            }
        }

        // Daily habit logs
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, water_ml, sleep_minutes, sleep_quality, steps, is_rest_day, updated_at FROM daily_habit_logs ORDER BY date DESC")?;
            let rows = stmt.query_map([], |row| {
                let qual: i64 = row.get(5)?;
                let rest_val: i64 = row.get(7)?;
                Ok(DailyHabitLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    water_ml: row.get(3)?,
                    sleep_minutes: row.get(4)?,
                    sleep_quality: qual as u8,
                    steps: row.get(6)?,
                    is_rest_day: rest_val != 0,
                    updated_at: row.get(8)?,
                })
            })?;
            for item in rows {
                payload.daily_habit_logs.push(item?);
            }
        }

        Ok(payload)
    }

    /// Count existing accounts in the database
    pub fn count_accounts(&self) -> Result<usize> {
        let count: i64 = self.conn.query_row("SELECT COUNT(*) FROM accounts", [], |r| r.get(0))?;
        Ok(count as usize)
    }

    /// Create new user account
    pub fn create_account(&self, username: &str, password_hash: &str, display_name: &str) -> Result<UserAccount> {
        let id = format!("usr-{}", uuid::Uuid::new_v4());
        let now = chrono::Utc::now().timestamp_millis();
        self.conn.execute(
            "INSERT INTO accounts (id, username, password_hash, display_name, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![id, username, password_hash, display_name, now],
        )?;

        Ok(UserAccount {
            id,
            username: username.to_string(),
            password_hash: password_hash.to_string(),
            display_name: display_name.to_string(),
            created_at: now,
        })
    }

    /// Find account by username (case-insensitive)
    pub fn find_account_by_username(&self, username: &str) -> Result<Option<UserAccount>> {
        let mut stmt = self.conn.prepare("SELECT id, username, password_hash, display_name, created_at FROM accounts WHERE LOWER(username) = LOWER(?1) LIMIT 1")?;
        let mut rows = stmt.query(params![username])?;
        if let Some(row) = rows.next()? {
            Ok(Some(UserAccount {
                id: row.get(0)?,
                username: row.get(1)?,
                password_hash: row.get(2)?,
                display_name: row.get(3)?,
                created_at: row.get(4)?,
            }))
        } else {
            Ok(None)
        }
    }

    /// Find account by ID
    pub fn find_account_by_id(&self, id: &str) -> Result<Option<UserAccount>> {
        let mut stmt = self.conn.prepare("SELECT id, username, password_hash, display_name, created_at FROM accounts WHERE id = ?1 LIMIT 1")?;
        let mut rows = stmt.query(params![id])?;
        if let Some(row) = rows.next()? {
            Ok(Some(UserAccount {
                id: row.get(0)?,
                username: row.get(1)?,
                password_hash: row.get(2)?,
                display_name: row.get(3)?,
                created_at: row.get(4)?,
            }))
        } else {
            Ok(None)
        }
    }

    /// Create persistent auth session token (valid for 365 days for seamless auto-login)
    pub fn create_session(&self, account_id: &str) -> Result<String> {
        let token = format!("tok-{}", uuid::Uuid::new_v4());
        let expires_at = chrono::Utc::now().timestamp_millis() + (365 * 24 * 3600 * 1000);
        self.conn.execute(
            "INSERT INTO auth_sessions (token, account_id, expires_at) VALUES (?1, ?2, ?3)",
            params![token, account_id, expires_at],
        )?;
        Ok(token)
    }

    /// Verify session token and retrieve account
    pub fn verify_session(&self, token: &str) -> Result<Option<UserAccount>> {
        let now = chrono::Utc::now().timestamp_millis();
        let mut stmt = self.conn.prepare(
            "SELECT a.id, a.username, a.password_hash, a.display_name, a.created_at
             FROM auth_sessions s
             JOIN accounts a ON a.id = s.account_id
             WHERE s.token = ?1 AND s.expires_at > ?2 LIMIT 1"
        )?;
        let mut rows = stmt.query(params![token, now])?;
        if let Some(row) = rows.next()? {
            Ok(Some(UserAccount {
                id: row.get(0)?,
                username: row.get(1)?,
                password_hash: row.get(2)?,
                display_name: row.get(3)?,
                created_at: row.get(4)?,
            }))
        } else {
            Ok(None)
        }
    }

    /// Delete session on logout
    pub fn delete_session(&self, token: &str) -> Result<()> {
        self.conn.execute("DELETE FROM auth_sessions WHERE token = ?1", params![token])?;
        Ok(())
    }

    /// Save Health Connect / Apple Health data log
    pub fn save_health_connect_log(&self, p: &HealthConnectPayload) -> Result<()> {
        let now = chrono::Utc::now().timestamp_millis();
        Self::upsert_health_connect_conn(&self.conn, p, now)
    }

    fn upsert_health_connect_conn(
        conn: &Connection,
        p: &HealthConnectPayload,
        now: i64,
    ) -> Result<()> {
        let clean_uid = if p.user_id.trim().is_empty() {
            "default-user"
        } else {
            p.user_id.trim()
        };
        let clean_source = if p.source.trim().is_empty() {
            "apple_health"
        } else {
            p.source.trim()
        };
        let id = format!("hc-{}-{}-{}", clean_uid, clean_source, p.date);
        conn.execute(
            "INSERT INTO health_connect_logs (id, user_id, source, date, steps, active_calories, heart_rate_avg, sleep_minutes, distance_km, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(id) DO UPDATE SET
                steps = COALESCE(excluded.steps, health_connect_logs.steps),
                active_calories = COALESCE(excluded.active_calories, health_connect_logs.active_calories),
                heart_rate_avg = COALESCE(excluded.heart_rate_avg, health_connect_logs.heart_rate_avg),
                sleep_minutes = COALESCE(excluded.sleep_minutes, health_connect_logs.sleep_minutes),
                distance_km = COALESCE(excluded.distance_km, health_connect_logs.distance_km),
                updated_at = excluded.updated_at;",
            params![
                id,
                clean_uid,
                clean_source,
                p.date,
                p.steps,
                p.active_calories,
                p.heart_rate_avg,
                p.sleep_minutes,
                p.distance_km,
                now
            ],
        )?;

        // Sync steps and sleep_minutes into daily_habit_logs safely
        if p.steps.is_some() || p.sleep_minutes.is_some() {
            let habit_id = format!("habit-{}-{}", clean_uid, p.date);
            let steps_val = p.steps.unwrap_or(0);
            let sleep_val = p.sleep_minutes.unwrap_or(0);
            conn.execute(
                "INSERT INTO daily_habit_logs (id, user_id, date, water_ml, sleep_minutes, sleep_quality, steps, is_rest_day, updated_at)
                 VALUES (?1, ?2, ?3, 0, ?4, 3, ?5, 0, ?6)
                 ON CONFLICT(id) DO UPDATE SET
                    steps = MAX(excluded.steps, daily_habit_logs.steps),
                    sleep_minutes = MAX(excluded.sleep_minutes, daily_habit_logs.sleep_minutes),
                    updated_at = MAX(excluded.updated_at, daily_habit_logs.updated_at);",
                params![habit_id, clean_uid, p.date, sleep_val, steps_val, now],
            )?;
        }
        Ok(())
    }

    /// Transactional batch save for Apple Health XML or Health Connect multi-day imports
    pub fn save_health_connect_batch(&mut self, records: &[HealthConnectPayload]) -> Result<usize> {
        let tx = self.conn.transaction()?;
        let now = chrono::Utc::now().timestamp_millis();
        let mut count = 0;
        for rec in records {
            if rec.date.trim().is_empty() {
                continue;
            }
            Self::upsert_health_connect_conn(&tx, rec, now)?;
            count += 1;
        }
        tx.commit()?;
        Ok(count)
    }

    /// Retrieve recent synced health records for display in app
    pub fn get_health_connect_logs(
        &self,
        user_id: Option<&str>,
        limit: usize,
    ) -> Result<Vec<HealthConnectRecord>> {
        let mut results = Vec::new();
        let limit_i64 = limit.min(100) as i64;
        if let Some(uid) = user_id.filter(|s| !s.trim().is_empty()) {
            let mut stmt = self.conn.prepare(
                "SELECT id, user_id, source, date, steps, active_calories, heart_rate_avg, sleep_minutes, distance_km, updated_at
                 FROM health_connect_logs
                 WHERE user_id = ?1
                 ORDER BY date DESC, updated_at DESC
                 LIMIT ?2",
            )?;
            let rows = stmt.query_map(params![uid.trim(), limit_i64], |row| {
                Ok(HealthConnectRecord {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    source: row.get(2)?,
                    date: row.get(3)?,
                    steps: row.get(4)?,
                    active_calories: row.get(5)?,
                    heart_rate_avg: row.get(6)?,
                    sleep_minutes: row.get(7)?,
                    distance_km: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            })?;
            for item in rows {
                results.push(item?);
            }
        } else {
            let mut stmt = self.conn.prepare(
                "SELECT id, user_id, source, date, steps, active_calories, heart_rate_avg, sleep_minutes, distance_km, updated_at
                 FROM health_connect_logs
                 ORDER BY date DESC, updated_at DESC
                 LIMIT ?1",
            )?;
            let rows = stmt.query_map(params![limit_i64], |row| {
                Ok(HealthConnectRecord {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    source: row.get(2)?,
                    date: row.get(3)?,
                    steps: row.get(4)?,
                    active_calories: row.get(5)?,
                    heart_rate_avg: row.get(6)?,
                    sleep_minutes: row.get(7)?,
                    distance_km: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            })?;
            for item in rows {
                results.push(item?);
            }
        }
        Ok(results)
    }

    /// User-scoped snapshot retrieval for multi-user support
    pub fn get_user_snapshot(&self, user_id: &str) -> Result<SyncPayload> {
        let mut payload = SyncPayload {
            client_timestamp: chrono::Utc::now().timestamp_millis(),
            ..Default::default()
        };

        // User Profile
        {
            let mut stmt = self.conn.prepare("SELECT id, name, age, gender, height_cm, weight_kg, activity_level, goal, target_calories, target_protein_g, target_carbs_g, target_fat_g, target_water_ml, updated_at FROM user_profiles WHERE id = ?1 LIMIT 1")?;
            let mut rows = stmt.query(params![user_id])?;
            if let Some(row) = rows.next()? {
                payload.profile = Some(UserProfile {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    age: row.get(2)?,
                    gender: row.get(3)?,
                    height_cm: row.get(4)?,
                    weight_kg: row.get(5)?,
                    activity_level: row.get(6)?,
                    goal: row.get(7)?,
                    target_calories: row.get(8)?,
                    target_protein_g: row.get(9)?,
                    target_carbs_g: row.get(10)?,
                    target_fat_g: row.get(11)?,
                    target_water_ml: row.get(12)?,
                    updated_at: row.get(13)?,
                });
            }
        }

        // Food logs scoped to user
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, meal_type, food_name, serving_count, serving_unit, calories, protein_g, carbs_g, fat_g, updated_at FROM food_logs WHERE user_id = ?1 ORDER BY date DESC, updated_at DESC")?;
            let rows = stmt.query_map(params![user_id], |row| {
                Ok(FoodLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    meal_type: row.get(3)?,
                    food_name: row.get(4)?,
                    serving_count: row.get(5)?,
                    serving_unit: row.get(6)?,
                    calories: row.get(7)?,
                    protein_g: row.get(8)?,
                    carbs_g: row.get(9)?,
                    fat_g: row.get(10)?,
                    updated_at: row.get(11)?,
                })
            })?;
            for item in rows {
                payload.food_logs.push(item?);
            }
        }

        // Workout logs scoped to user
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, routine_name, exercises_json, duration_minutes, total_volume_kg, notes, is_pr, updated_at FROM workout_logs WHERE user_id = ?1 ORDER BY date DESC")?;
            let rows = stmt.query_map(params![user_id], |row| {
                let json_str: String = row.get(4)?;
                let exercises: Vec<ExerciseItem> = serde_json::from_str(&json_str).unwrap_or_default();
                let is_pr_val: i64 = row.get(8)?;
                Ok(WorkoutLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    routine_name: row.get(3)?,
                    exercises,
                    duration_minutes: row.get(5)?,
                    total_volume_kg: row.get(6)?,
                    notes: row.get(7)?,
                    is_pr: is_pr_val != 0,
                    updated_at: row.get(9)?,
                })
            })?;
            for item in rows {
                payload.workout_logs.push(item?);
            }
        }

        // Cardio logs scoped to user
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, activity_type, distance_km, duration_minutes, pace_min_km, avg_speed_kmh, calories_burned, updated_at FROM cardio_logs WHERE user_id = ?1 ORDER BY date DESC")?;
            let rows = stmt.query_map(params![user_id], |row| {
                Ok(CardioLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    activity_type: row.get(3)?,
                    distance_km: row.get(4)?,
                    duration_minutes: row.get(5)?,
                    pace_min_km: row.get(6)?,
                    avg_speed_kmh: row.get(7)?,
                    calories_burned: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            })?;
            for item in rows {
                payload.cardio_logs.push(item?);
            }
        }

        // Fat burner logs scoped to user
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, program_id, program_name, duration_seconds, calories_burned, completed, updated_at FROM fat_burner_logs WHERE user_id = ?1 ORDER BY date DESC")?;
            let rows = stmt.query_map(params![user_id], |row| {
                let comp_val: i64 = row.get(7)?;
                Ok(FatBurnerLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    program_id: row.get(3)?,
                    program_name: row.get(4)?,
                    duration_seconds: row.get(5)?,
                    calories_burned: row.get(6)?,
                    completed: comp_val != 0,
                    updated_at: row.get(8)?,
                })
            })?;
            for item in rows {
                payload.fat_burner_logs.push(item?);
            }
        }

        // Body metric logs scoped to user
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, weight_kg, neck_cm, waist_cm, hip_cm, bmi, body_fat_pct, updated_at FROM body_metric_logs WHERE user_id = ?1 ORDER BY date DESC")?;
            let rows = stmt.query_map(params![user_id], |row| {
                Ok(BodyMetricLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    weight_kg: row.get(3)?,
                    neck_cm: row.get(4)?,
                    waist_cm: row.get(5)?,
                    hip_cm: row.get(6)?,
                    bmi: row.get(7)?,
                    body_fat_pct: row.get(8)?,
                    updated_at: row.get(9)?,
                })
            })?;
            for item in rows {
                payload.body_metric_logs.push(item?);
            }
        }

        // Daily habit logs scoped to user
        {
            let mut stmt = self.conn.prepare("SELECT id, user_id, date, water_ml, sleep_minutes, sleep_quality, steps, is_rest_day, updated_at FROM daily_habit_logs WHERE user_id = ?1 ORDER BY date DESC")?;
            let rows = stmt.query_map(params![user_id], |row| {
                let qual: i64 = row.get(5)?;
                let rest_val: i64 = row.get(7)?;
                Ok(DailyHabitLog {
                    id: row.get(0)?,
                    user_id: row.get(1)?,
                    date: row.get(2)?,
                    water_ml: row.get(3)?,
                    sleep_minutes: row.get(4)?,
                    sleep_quality: qual as u8,
                    steps: row.get(6)?,
                    is_rest_day: rest_val != 0,
                    updated_at: row.get(8)?,
                })
            })?;
            for item in rows {
                payload.daily_habit_logs.push(item?);
            }
        }

        Ok(payload)
    }

    /// Count existing user profiles
    pub fn count_profiles(&self) -> Result<usize> {
        let count: i64 = self.conn.query_row("SELECT COUNT(*) FROM user_profiles", [], |r| r.get(0))?;
        Ok(count as usize)
    }

    /// Returns true only when no accounts, profiles, or user activity logs exist yet.
    pub fn is_empty(&self) -> Result<bool> {
        let tables = [
            "accounts",
            "user_profiles",
            "food_logs",
            "workout_logs",
            "cardio_logs",
            "fat_burner_logs",
            "body_metric_logs",
            "daily_habit_logs",
        ];
        for table in tables {
            let count: i64 = self
                .conn
                .query_row(&format!("SELECT COUNT(*) FROM {}", table), [], |r| r.get(0))?;
            if count > 0 {
                return Ok(false);
            }
        }
        Ok(true)
    }

    /// Complete server-side snapshot for external HDD backup only (includes accounts, active sessions, all profiles, and health logs).
    pub fn get_full_backup_snapshot(&self) -> Result<FullBackupSnapshot> {
        let sync = self.get_full_snapshot()?;
        let mut profiles = Vec::new();
        {
            let mut stmt = self.conn.prepare(
                "SELECT id, name, age, gender, height_cm, weight_kg, activity_level, goal, target_calories, target_protein_g, target_carbs_g, target_fat_g, target_water_ml, updated_at FROM user_profiles"
            )?;
            let rows = stmt.query_map([], |row| {
                Ok(UserProfile {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    age: row.get(2)?,
                    gender: row.get(3)?,
                    height_cm: row.get(4)?,
                    weight_kg: row.get(5)?,
                    activity_level: row.get(6)?,
                    goal: row.get(7)?,
                    target_calories: row.get(8)?,
                    target_protein_g: row.get(9)?,
                    target_carbs_g: row.get(10)?,
                    target_fat_g: row.get(11)?,
                    target_water_ml: row.get(12)?,
                    updated_at: row.get(13)?,
                })
            })?;
            for item in rows {
                profiles.push(item?);
            }
        }

        let mut accounts = Vec::new();
        {
            let mut stmt = self.conn.prepare(
                "SELECT id, username, password_hash, display_name, created_at FROM accounts ORDER BY created_at ASC"
            )?;
            let rows = stmt.query_map([], |row| {
                Ok(UserAccount {
                    id: row.get(0)?,
                    username: row.get(1)?,
                    password_hash: row.get(2)?,
                    display_name: row.get(3)?,
                    created_at: row.get(4)?,
                })
            })?;
            for item in rows {
                accounts.push(item?);
            }
        }

        let now = chrono::Utc::now().timestamp_millis();
        let mut auth_sessions = Vec::new();
        {
            let mut stmt = self.conn.prepare(
                "SELECT token, account_id, expires_at FROM auth_sessions WHERE expires_at > ?1"
            )?;
            let rows = stmt.query_map(params![now], |row| {
                Ok(AuthSession {
                    token: row.get(0)?,
                    account_id: row.get(1)?,
                    expires_at: row.get(2)?,
                })
            })?;
            for item in rows {
                auth_sessions.push(item?);
            }
        }

        let health_connect_logs = self.get_health_connect_logs(None, 500)?;

        Ok(FullBackupSnapshot {
            sync,
            profiles,
            accounts,
            auth_sessions,
            health_connect_logs,
        })
    }

    /// Safely restores a full backup snapshot in a single atomic transaction without overwriting existing accounts or newer logs.
    pub fn restore_full_backup_snapshot(&mut self, backup: &FullBackupSnapshot) -> Result<usize> {
        let tx = self.conn.transaction()?;
        let mut count = 0;

        {
            let mut stmt = tx.prepare(
                "INSERT INTO user_profiles (id, name, age, gender, height_cm, weight_kg, activity_level, goal, target_calories, target_protein_g, target_carbs_g, target_fat_g, target_water_ml, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
                 ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name, age = excluded.age, gender = excluded.gender,
                    height_cm = excluded.height_cm, weight_kg = excluded.weight_kg,
                    activity_level = excluded.activity_level, goal = excluded.goal,
                    target_calories = excluded.target_calories, target_protein_g = excluded.target_protein_g,
                    target_carbs_g = excluded.target_carbs_g, target_fat_g = excluded.target_fat_g,
                    target_water_ml = excluded.target_water_ml, updated_at = excluded.updated_at
                 WHERE excluded.updated_at > user_profiles.updated_at;"
            )?;
            for p in &backup.profiles {
                stmt.execute(params![
                    p.id, p.name, p.age, p.gender, p.height_cm, p.weight_kg,
                    p.activity_level, p.goal, p.target_calories, p.target_protein_g,
                    p.target_carbs_g, p.target_fat_g, p.target_water_ml, p.updated_at
                ])?;
                count += 1;
            }
        }

        {
            let mut stmt = tx.prepare(
                "INSERT OR IGNORE INTO accounts (id, username, password_hash, display_name, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)"
            )?;
            for acc in &backup.accounts {
                stmt.execute(params![
                    acc.id, acc.username, acc.password_hash, acc.display_name, acc.created_at
                ])?;
                count += 1;
            }
        }

        {
            let mut stmt = tx.prepare(
                "INSERT OR IGNORE INTO auth_sessions (token, account_id, expires_at)
                 VALUES (?1, ?2, ?3)"
            )?;
            for s in &backup.auth_sessions {
                stmt.execute(params![s.token, s.account_id, s.expires_at])?;
                count += 1;
            }
        }

        {
            let mut stmt = tx.prepare(
                "INSERT INTO health_connect_logs (id, user_id, source, date, steps, active_calories, heart_rate_avg, sleep_minutes, distance_km, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
                 ON CONFLICT(id) DO UPDATE SET
                    steps = COALESCE(excluded.steps, health_connect_logs.steps),
                    active_calories = COALESCE(excluded.active_calories, health_connect_logs.active_calories),
                    heart_rate_avg = COALESCE(excluded.heart_rate_avg, health_connect_logs.heart_rate_avg),
                    sleep_minutes = COALESCE(excluded.sleep_minutes, health_connect_logs.sleep_minutes),
                    distance_km = COALESCE(excluded.distance_km, health_connect_logs.distance_km),
                    updated_at = excluded.updated_at
                 WHERE excluded.updated_at >= health_connect_logs.updated_at;"
            )?;
            for h in &backup.health_connect_logs {
                stmt.execute(params![
                    h.id, h.user_id, h.source, h.date, h.steps, h.active_calories,
                    h.heart_rate_avg, h.sleep_minutes, h.distance_km, h.updated_at
                ])?;
                count += 1;
            }
        }

        count += Self::apply_sync_payload_tx(&tx, &backup.sync)?;
        tx.commit()?;
        Ok(count)
    }

    /// Delete a food log entry by ID
    pub fn delete_food_log(&self, id: &str) -> Result<usize> {
        let deleted = self.conn.execute("DELETE FROM food_logs WHERE id = ?1", params![id])?;
        Ok(deleted)
    }

    /// Create a scoped integration token record (stores SHA-256 hash only, never plaintext)
    pub fn create_bridge_token(
        &self,
        id: &str,
        label: &str,
        token_hash: &str,
        scopes: &[String],
        account_id: &str,
        account_name: &str,
        created_at: i64,
    ) -> Result<()> {
        let scopes_json = serde_json::to_string(scopes).unwrap_or_else(|_| "[]".to_string());
        self.conn.execute(
            "INSERT INTO bridge_tokens (id, label, token_hash, scopes, account_id, account_name, created_at, last_used_at, revoked_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, NULL, NULL)",
            params![id, label, token_hash, scopes_json, account_id, account_name, created_at],
        )?;
        Ok(())
    }

    /// List all bridge tokens without returning token_hash or any secret material
    pub fn list_bridge_tokens(&self) -> Result<Vec<BridgeTokenRecord>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, label, scopes, account_id, account_name, created_at, last_used_at, revoked_at
             FROM bridge_tokens
             ORDER BY created_at DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            let scopes_json: String = row.get(2)?;
            let scopes: Vec<String> = serde_json::from_str(&scopes_json).unwrap_or_default();
            Ok(BridgeTokenRecord {
                id: row.get(0)?,
                label: row.get(1)?,
                scopes,
                account_id: row.get(3)?,
                account_name: row.get(4)?,
                created_at: row.get(5)?,
                last_used_at: row.get(6)?,
                revoked_at: row.get(7)?,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    /// Return all non-revoked bridge tokens with hashes for constant-time verification
    pub fn list_active_bridge_token_hashes(&self) -> Result<Vec<ActiveBridgeTokenHash>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, token_hash, scopes, account_id, account_name
             FROM bridge_tokens
             WHERE revoked_at IS NULL",
        )?;
        let rows = stmt.query_map([], |row| {
            let scopes_json: String = row.get(2)?;
            let scopes: Vec<String> = serde_json::from_str(&scopes_json).unwrap_or_default();
            Ok(ActiveBridgeTokenHash {
                id: row.get(0)?,
                token_hash: row.get(1)?,
                scopes,
                account_id: row.get(3)?,
                account_name: row.get(4)?,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    /// Look up a single user profile identity joined with optional account username
    pub fn find_profile_identity(&self, account_id: &str) -> Result<Option<ProfileIdentity>> {
        let mut stmt = self.conn.prepare(
            "SELECT p.id, p.name, a.username
             FROM user_profiles p
             LEFT JOIN accounts a ON a.id = p.id
             WHERE p.id = ?1
             LIMIT 1",
        )?;
        let mut rows = stmt.query(params![account_id])?;
        if let Some(row) = rows.next()? {
            Ok(Some(ProfileIdentity {
                id: row.get(0)?,
                name: row.get(1)?,
                username: row.get(2)?,
            }))
        } else {
            Ok(None)
        }
    }

    /// List all user profile identities joined with optional account usernames
    pub fn list_profile_identities(&self) -> Result<Vec<ProfileIdentity>> {
        let mut stmt = self.conn.prepare(
            "SELECT p.id, p.name, a.username
             FROM user_profiles p
             LEFT JOIN accounts a ON a.id = p.id
             ORDER BY p.updated_at DESC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(ProfileIdentity {
                id: row.get(0)?,
                name: row.get(1)?,
                username: row.get(2)?,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    /// Update last_used_at timestamp for a verified bridge token
    pub fn touch_bridge_token(&self, id: &str, now: i64) -> Result<()> {
        self.conn.execute(
            "UPDATE bridge_tokens SET last_used_at = ?1 WHERE id = ?2",
            params![now, id],
        )?;
        Ok(())
    }

    /// Revoke a bridge token by setting revoked_at = now. Returns rows updated.
    pub fn revoke_bridge_token(&self, id: &str, now: i64) -> Result<usize> {
        let updated = self.conn.execute(
            "UPDATE bridge_tokens SET revoked_at = COALESCE(revoked_at, ?1) WHERE id = ?2",
            params![now, id],
        )?;
        Ok(updated)
    }

    /// Look up a stored idempotency response for the given key and endpoint (retains >= 30 days)
    pub fn get_bridge_idempotency(&self, key: &str, endpoint: &str) -> Result<Option<(i32, String)>> {
        let thirty_days_ms: i64 = 30 * 24 * 3600 * 1000;
        let cutoff = chrono::Utc::now().timestamp_millis() - thirty_days_ms;
        let mut stmt = self.conn.prepare(
            "SELECT status_code, response_json
             FROM bridge_idempotency
             WHERE key = ?1 AND endpoint = ?2 AND created_at >= ?3
             LIMIT 1",
        )?;
        let mut rows = stmt.query(params![key, endpoint, cutoff])?;
        if let Some(row) = rows.next()? {
            Ok(Some((row.get(0)?, row.get(1)?)))
        } else {
            Ok(None)
        }
    }

    /// Persist an idempotency record and prune entries older than 30 days
    pub fn save_bridge_idempotency(
        &self,
        key: &str,
        endpoint: &str,
        status_code: i32,
        response_json: &str,
        created_at: i64,
    ) -> Result<()> {
        let thirty_days_ms: i64 = 30 * 24 * 3600 * 1000;
        let cutoff = created_at - thirty_days_ms;
        self.conn.execute(
            "DELETE FROM bridge_idempotency WHERE created_at < ?1",
            params![cutoff],
        )?;
        self.conn.execute(
            "INSERT OR REPLACE INTO bridge_idempotency (key, endpoint, status_code, response_json, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![key, endpoint, status_code, response_json, created_at],
        )?;
        Ok(())
    }

    /// Retrieve the primary active user ID for bridge operations (first user profile or account, else "default-user")
    pub fn primary_user_id(&self) -> String {
        if let Ok(id) = self
            .conn
            .query_row("SELECT id FROM user_profiles ORDER BY updated_at DESC LIMIT 1", [], |r| {
                r.get::<_, String>(0)
            })
        {
            if !id.trim().is_empty() {
                return id;
            }
        }
        if let Ok(id) = self
            .conn
            .query_row("SELECT id FROM accounts ORDER BY created_at ASC LIMIT 1", [], |r| {
                r.get::<_, String>(0)
            })
        {
            if !id.trim().is_empty() {
                return id;
            }
        }
        "default-user".to_string()
    }

    /// Look up a single bridge token metadata row by ID (without token_hash)
    pub fn find_bridge_token_by_id(&self, id: &str) -> Result<Option<BridgeTokenRecord>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, label, scopes, account_id, account_name, created_at, last_used_at, revoked_at
             FROM bridge_tokens
             WHERE id = ?1
             LIMIT 1",
        )?;
        let mut rows = stmt.query(params![id])?;
        if let Some(row) = rows.next()? {
            let scopes_json: String = row.get(2)?;
            let scopes: Vec<String> = serde_json::from_str(&scopes_json).unwrap_or_default();
            Ok(Some(BridgeTokenRecord {
                id: row.get(0)?,
                label: row.get(1)?,
                scopes,
                account_id: row.get(3)?,
                account_name: row.get(4)?,
                created_at: row.get(5)?,
                last_used_at: row.get(6)?,
                revoked_at: row.get(7)?,
            }))
        } else {
            Ok(None)
        }
    }

    /// Read maximum number of personal accounts allowed to hold the App Admin badge (CLI-configured, default 3)
    pub fn get_max_app_admins(&self) -> i64 {
        self.conn
            .query_row(
                "SELECT value FROM app_settings WHERE key = 'max_app_admins'",
                [],
                |r| r.get::<_, String>(0),
            )
            .ok()
            .and_then(|v| v.trim().parse::<i64>().ok())
            .filter(|&n| n >= 1)
            .unwrap_or(3)
    }

    /// Update maximum App Admin badge holders (called exclusively from server CLI)
    pub fn set_max_app_admins(&self, limit: i64) -> Result<()> {
        let clamped = limit.clamp(1, 20);
        self.conn.execute(
            "INSERT INTO app_settings (key, value) VALUES ('max_app_admins', ?1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![clamped.to_string()],
        )?;
        Ok(())
    }

    pub fn count_app_admins(&self) -> Result<usize> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM app_admins", [], |r| r.get(0))?;
        Ok(count as usize)
    }

    /// Create or update a standalone App Admin account (separate from personal fitness accounts)
    pub fn upsert_app_admin(
        &self,
        username: &str,
        password_hash: &str,
        display_name: &str,
    ) -> Result<AppAdminAccount> {
        let clean_user = username.trim();
        let clean_name = if display_name.trim().is_empty() {
            "Admin Aplikasi"
        } else {
            display_name.trim()
        };
        let now = chrono::Utc::now().timestamp_millis();
        if let Some(existing) = self.find_app_admin_by_username(clean_user)? {
            self.conn.execute(
                "UPDATE app_admins SET password_hash = ?1, display_name = ?2 WHERE id = ?3",
                params![password_hash, clean_name, existing.id],
            )?;
            return Ok(AppAdminAccount {
                id: existing.id,
                username: existing.username,
                password_hash: password_hash.to_string(),
                display_name: clean_name.to_string(),
                created_at: existing.created_at,
            });
        }
        let id = format!("adm-{}", uuid::Uuid::new_v4());
        self.conn.execute(
            "INSERT INTO app_admins (id, username, password_hash, display_name, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![id, clean_user, password_hash, clean_name, now],
        )?;
        Ok(AppAdminAccount {
            id,
            username: clean_user.to_string(),
            password_hash: password_hash.to_string(),
            display_name: clean_name.to_string(),
            created_at: now,
        })
    }

    pub fn find_app_admin_by_username(&self, username: &str) -> Result<Option<AppAdminAccount>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, username, password_hash, display_name, created_at
             FROM app_admins
             WHERE LOWER(username) = LOWER(?1)
             LIMIT 1",
        )?;
        let mut rows = stmt.query(params![username.trim()])?;
        if let Some(row) = rows.next()? {
            Ok(Some(AppAdminAccount {
                id: row.get(0)?,
                username: row.get(1)?,
                password_hash: row.get(2)?,
                display_name: row.get(3)?,
                created_at: row.get(4)?,
            }))
        } else {
            Ok(None)
        }
    }

    pub fn list_app_admins(&self) -> Result<Vec<(String, String, String, i64)>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, username, display_name, created_at FROM app_admins ORDER BY created_at ASC",
        )?;
        let rows = stmt.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    pub fn create_app_admin_session(
        &self,
        admin_id: &str,
        username: &str,
        display_name: &str,
    ) -> Result<String> {
        let token = format!("admtok-{}", uuid::Uuid::new_v4());
        let now = chrono::Utc::now().timestamp_millis();
        let expires_at = now + (30 * 24 * 3600 * 1000);
        let _ = self.conn.execute(
            "DELETE FROM app_admin_sessions WHERE expires_at < ?1",
            params![now],
        );
        self.conn.execute(
            "INSERT INTO app_admin_sessions (token, admin_id, username, display_name, expires_at)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![token, admin_id, username, display_name, expires_at],
        )?;
        Ok(token)
    }

    pub fn verify_app_admin_session(&self, token: &str) -> Result<Option<AppAdminSession>> {
        let now = chrono::Utc::now().timestamp_millis();
        let mut stmt = self.conn.prepare(
            "SELECT token, admin_id, username, display_name, expires_at
             FROM app_admin_sessions
             WHERE token = ?1 AND expires_at > ?2
             LIMIT 1",
        )?;
        let mut rows = stmt.query(params![token.trim(), now])?;
        if let Some(row) = rows.next()? {
            Ok(Some(AppAdminSession {
                token: row.get(0)?,
                admin_id: row.get(1)?,
                username: row.get(2)?,
                display_name: row.get(3)?,
                expires_at: row.get(4)?,
            }))
        } else {
            Ok(None)
        }
    }

    pub fn delete_app_admin_session(&self, token: &str) -> Result<()> {
        self.conn.execute(
            "DELETE FROM app_admin_sessions WHERE token = ?1",
            params![token.trim()],
        )?;
        Ok(())
    }

    pub fn is_user_app_admin(&self, user_id: &str) -> bool {
        self.conn
            .query_row(
                "SELECT 1 FROM app_admin_grants WHERE user_id = ?1 LIMIT 1",
                params![user_id.trim()],
                |_| Ok(()),
            )
            .is_ok()
    }

    /// Grant App Admin badge to a personal account while enforcing CLI-configured slot limit
    pub fn grant_app_admin_badge(&self, user_id: &str, granted_by_admin_id: &str) -> std::result::Result<(), String> {
        let clean_uid = user_id.trim();
        if clean_uid.is_empty() {
            return Err("ID akun tidak valid.".to_string());
        }
        if self.is_user_app_admin(clean_uid) {
            return Ok(());
        }
        let max_admins = self.get_max_app_admins();
        let used: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM app_admin_grants", [], |r| r.get(0))
            .map_err(|_| "Gagal membaca kuota Admin Aplikasi.".to_string())?;
        if used >= max_admins {
            return Err(format!(
                "Batas slot pemegang lencana Admin sudah penuh ({}/{}). Cabut salah satu atau ubah batas melalui terminal server (--set-max-app-admins).",
                used, max_admins
            ));
        }
        let now = chrono::Utc::now().timestamp_millis();
        self.conn
            .execute(
                "INSERT INTO app_admin_grants (user_id, granted_by_admin_id, granted_at)
                 VALUES (?1, ?2, ?3)",
                params![clean_uid, granted_by_admin_id, now],
            )
            .map_err(|_| "Gagal menautkan lencana Admin ke akun.".to_string())?;
        Ok(())
    }

    pub fn revoke_app_admin_badge(&self, user_id_or_username: &str) -> Result<usize> {
        let clean = user_id_or_username.trim();
        let target_id = if let Some(acc) = self.find_account_by_username(clean)? {
            acc.id
        } else {
            clean.to_string()
        };
        let deleted = self.conn.execute(
            "DELETE FROM app_admin_grants WHERE user_id = ?1",
            params![target_id],
        )?;
        Ok(deleted)
    }

    pub fn list_app_admin_grants(&self) -> Result<Vec<AppAdminGrantInfo>> {
        let mut stmt = self.conn.prepare(
            "SELECT g.user_id, COALESCE(a.username, g.user_id), COALESCE(a.display_name, p.name, g.user_id), g.granted_by_admin_id, g.granted_at
             FROM app_admin_grants g
             LEFT JOIN accounts a ON a.id = g.user_id
             LEFT JOIN user_profiles p ON p.id = g.user_id
             ORDER BY g.granted_at ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(AppAdminGrantInfo {
                user_id: r.get(0)?,
                username: r.get(1)?,
                display_name: r.get(2)?,
                granted_by_admin_id: r.get(3)?,
                granted_at: r.get(4)?,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    /// List registered user accounts (without password_hash) for Master Bridge directory discovery
    pub fn list_registered_accounts(&self) -> Result<Vec<RegisteredAccountInfo>> {
        let mut stmt = self.conn.prepare(
            "SELECT a.id, a.username, a.display_name,
                    CASE WHEN g.user_id IS NOT NULL THEN 1 ELSE 0 END AS is_admin
             FROM accounts a
             LEFT JOIN app_admin_grants g ON g.user_id = a.id
             ORDER BY a.created_at ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            let is_admin_int: i64 = r.get(3)?;
            Ok(RegisteredAccountInfo {
                id: r.get(0)?,
                username: r.get(1)?,
                display_name: r.get(2)?,
                has_password: true,
                is_app_admin: is_admin_int == 1,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }
}
