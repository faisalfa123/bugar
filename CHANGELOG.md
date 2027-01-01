# Changelog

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
