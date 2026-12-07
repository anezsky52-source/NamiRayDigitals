# Pijat Margaasih Login API

Backend Cloudflare Worker untuk login Super Admin dan 8 akun terapis. Frontend GitHub Pages tetap dipisahkan.

## File
- worker.js: API login, sesi, akun terapis, pasien, dan audit.
- schema.sql: tabel tambahan riwayat kunjungan dan audit.

## Prasyarat
1. Buat Cloudflare D1 database.
2. Jalankan schema database lama terlebih dahulu (tabel users, patients, sessions), lalu jalankan schema.sql.
3. Buat Worker dari worker.js.
4. Tambahkan D1 binding bernama DB.
5. Tambahkan Worker secret INITIAL_ADMIN_SETUP_KEY dengan nilai acak panjang.
6. Setelah setup admin berhasil, hapus INITIAL_ADMIN_SETUP_KEY.

## Inisialisasi
POST /api/setup-admin
Headers: Content-Type: application/json, X-Setup-Key: <secret>
Body: {"username":"rayvan","display_name":"Rayvan","password":"password-kuat-minimal-12-karakter"}

Endpoint setup hanya dapat membuat admin pertama kali. Setelah admin ada, endpoint terkunci.

## Login
POST /api/login
Body: {"username":"rayvan","password":"..."}
Simpan token yang diterima di sessionStorage browser dan kirim sebagai Authorization: Bearer <token>.

## Catatan penting
- Password di-hash dengan PBKDF2-HMAC-SHA-256 (310.000 iterasi) dan salt acak.
- Token sesi hanya disimpan sebagai SHA-256 hash di D1; masa berlaku 12 jam.
- API hanya menerima Origin GitHub Pages yang ditentukan di worker.js.
- Terapis hanya dapat membaca dan menambahkan pasien dengan owner_user_id miliknya.
- Admin dapat membaca seluruh pasien, mengelola akun terapis, menonaktifkan akun, reset password, dan melihat audit.
- Jangan pernah memasukkan password atau secret ke GitHub.
- Implementasi ini adalah fondasi backend. UI login/dashboard pada website perlu dihubungkan setelah Worker dan D1 aktif, dan perlu pengujian keamanan sebelum dipakai untuk data pasien nyata.
