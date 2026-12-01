# Pijat Terapi Margaasih — Management System

Aplikasi terpisah dari website utama. Tidak ada file website lama yang diubah.
## Struktur
- `public/index.html` — UI responsif
- `src/worker.js` — API, autentikasi, role admin/staff
- `schema.sql` — skema Cloudflare D1
- `wrangler.toml` — konfigurasi deploy
## Fitur awal
Login aman, dashboard, CRUD terapis, pelanggan, layanan, booking, transaksi, laporan, dan pengelolaan staf oleh admin.
## Deploy gratis (sesuai kuota Cloudflare Free)
1. Buat database D1 bernama `pijat-terapi-margaasih`.
2. Jalankan `wrangler d1 execute pijat-terapi-margaasih --remote --file=schema.sql`.
3. Isi `database_id` di `wrangler.toml`.
4. Pasang secret `BOOTSTRAP_KEY` dengan nilai acak kuat melalui `wrangler secret put BOOTSTRAP_KEY`.
5. Deploy Worker: `wrangler deploy`.
6. Buat administrator pertama dengan POST ke `/api/setup-admin`, JSON `{ "key":"...", "name":"...", "email":"...", "password":"minimal-12-karakter" }`. Endpoint hanya aktif jika tabel users masih kosong dan secret benar.
7. Hapus/nonaktifkan secret BOOTSTRAP_KEY setelah admin pertama dibuat.
8. Buka URL Worker untuk login. Gunakan HTTPS.
## Keamanan
- Password di-hash PBKDF2-SHA256 (210.000 iterasi) dengan salt acak.
- Session acak disimpan di D1; cookie HttpOnly, Secure, SameSite=Strict.
- Admin-only endpoint untuk manajemen akun.
- Jangan masukkan data pelanggan nyata sebelum HTTPS, backup, dan pengujian akses selesai.
## Batasan versi awal
Sistem ini merupakan fondasi operasional. Validasi relasi booking, audit log, ekspor laporan, pengaturan komisi, dan backup otomatis perlu ditambahkan sebelum pemakaian produksi luas. Jangan gunakan informasi kesehatan sensitif yang tidak diperlukan.
