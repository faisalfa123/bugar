# Changelog

## v0.1.8 (2027-01-02)
### Added & Changed
- **Penguncian kepemilikan akun (`account_id`) pada token Bridge API v1**:
  - Skema SQLite naik ke `PRAGMA user_version = 4` dengan migrasi idempoten yang menambahkan kolom `account_id TEXT NOT NULL DEFAULT ''` dan `account_name TEXT NOT NULL DEFAULT ''` serta indeks `idx_bridge_tokens_account` pada tabel `bridge_tokens` (backup otomatis `.bak-*` dibuat sebelum migrasi).
  - `POST /api/bridge/v1/tokens` menerima field opsional `account_id` (atau otomatis memakai profil sesi yang sedang login / profil tunggal), memvalidasi keberadaan `account_id` di tabel `user_profiles`, dan menyimpan `account_id` serta `account_name`.
  - `GET /api/bridge/v1/tokens` kini mengembalikan `account_id`, `account_name`, dan daftar `profiles` tanpa mengekspos `token_hash` maupun token mentah.
  - `GET /api/bridge/v1/health` mengembalikan `account_id` dan `account_name` sesuai token.
  - `GET /api/bridge/v1/summary` dan `POST /api/bridge/v1/logs` terisolasi ketat pada `account_id` milik token (termasuk scope `Idempotency-Key` dan ID baris per akun agar tidak terjadi tabrakan antar profil keluarga). Jika `account_id` terikat tidak ditemukan, API mengembalikan `404 NOT_FOUND` dengan pesan Bahasa Indonesia.
  - Kompatibilitas mundur untuk token lama v0.1.7 (`account_id = ''`): tetap diizinkan sementara hanya bila server memiliki profil tunggal; jika terdapat lebih dari satu profil, request ditolak `401 INVALID_TOKEN` dan UI Pengaturan menampilkan peringatan untuk membuat token baru per akun.
- **UI Pengaturan (`BridgeTokensCard.tsx`)**: dropdown pemilih Akun / Profil saat membuat token baru (default ke profil aktif), badge nama akun pada daftar token aktif, dan peringatan untuk token lama yang belum terikat akun.
- Dokumentasi `README.md` dan `CHANGELOG.md` diperbarui ke v0.1.8 serta ditambah test migrasi v3 ke v4 dan test isolasi ketat 2 profil.

## v0.1.7 (2027-01-01)
### Added
- **REST JSON Bridge API (`/api/bridge/v1/*`)** untuk integrasi Bumiayu Hall:
  - Tabel SQLite baru (migrasi idempoten, `PRAGMA user_version = 3`): `bridge_tokens` dan `bridge_idempotency`.
  - Autentikasi **Scoped Integration Token** (`X-Bridge-Token`, format `bhb_<base64url-32-bytes>`), disimpan sebagai hash **SHA-256** saja dan diverifikasi secara constant-time.
  - Manajemen token: `POST /api/bridge/v1/tokens`, `GET /api/bridge/v1/tokens`, `DELETE /api/bridge/v1/tokens/:id`.
  - Endpoint integrasi: `GET /api/bridge/v1/health`, `GET /api/bridge/v1/summary?date=YYYY-MM-DD`, `POST /api/bridge/v1/logs`.
  - **Idempotency replay** 30 hari memakai `Idempotency-Key` / `client_entry_id` dengan respons `200 OK` dan `idempotent_replay: true`.
  - **CORS lokal ketat** (`localhost`, `127.0.0.1`, `192.168.*.*`, `100.*.*.*`, dan `BRIDGE_ALLOWED_ORIGINS`) khusus untuk `/api/bridge/v1/*`.
  - Format error JSON seragam dalam Bahasa Indonesia.
- **UI Pengaturan Bridge API (Bumiayu Hall)** di halaman Pengaturan (`BridgeTokensCard.tsx`) untuk membuat token sekali tampil + salin, melihat daftar token aktif, dan mencabut token dengan konfirmasi.
- Dokumentasi Bridge API pada `README.md` dan test integrasi baru untuk token, hashing, revocation, dan idempotency.

## v0.1.6 (2026-12-27)
### Fixed & Added
- Persistensi lokasi database SQLite di luar folder repo (`$HOME/.local/share/bugar/bugar.db`), migrasi salinan 1x otomatis dari `./bugar.db` lama, backup otomatis `.bak-*` sebelum migrasi schema, `.env` session secret stabil, dan backup/restore akun & sesi ke HDD.
- Auto-pull data dari server saat cache browser kosong serta banner pemulihan akun di Onboarding.
- Penggantian video B-roll `.mp4` lama dengan animasi SVG interaktif step-by-step (`ExerciseStepAnimator.tsx`) yang sinkron dengan klik & highlight otomatis daftar Urutan Gerakan.
- Pemisahan panduan `dynamic-warmup` (**Pemanasan Dinamis & Mobilitas Sendi**) dan `aerobic-gymnastics` (**Senam Aerobik Low-Impact**), serta penggantian tombol **Tempo** menjadi **Metronom**.
