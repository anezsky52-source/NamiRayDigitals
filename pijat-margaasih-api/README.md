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


## Modul Pembayaran (Admin, Komitmen, ZIS)

Modul pembayaran menambahkan:
- POST /api/payments: pelanggan mengirim konfirmasi transfer tanpa login.
- GET /api/admin/payments: Super Admin melihat transaksi (token login wajib).
- PATCH /api/admin/payments/{id}/status: Super Admin mengubah status menjadi pending, verified, atau rejected.
- Setiap perubahan dicatat ke audit_logs.
- Frontend: formulir konfirmasi pada modal Pembayaran dan dashboard di /pembayaran-admin.html.

### Penerapan database dan Worker
1. Buka Cloudflare Dashboard → Workers & Pages → Worker API Pijat Margaasih → Edit Code.
2. Ganti seluruh kode Worker dengan isi file worker.js dari folder ini, lalu Deploy.
3. Buka D1 database yang sudah terhubung pada binding DB. Jangan membuat database baru.
4. Masuk tab Console dan jalankan seluruh isi payments-migration.sql satu kali.
5. Pastikan tabel payment_transactions sudah muncul. Jangan menjalankan migrasi berulang kali jika sudah berhasil; perintah CREATE TABLE IF NOT EXISTS aman, tetapi indeks juga akan tetap ada.
6. Buka https://anezsky52-source.github.io/NamiRayDigitals/pembayaran-admin.html, masukkan URL Worker yang benar, simpan, lalu login memakai akun Super Admin yang sudah ada.
7. Pada website, buka menu Pembayaran, pilih kategori, isi nama pengirim dan nominal, lalu kirim konfirmasi. Transaksi akan masuk ke dashboard dengan status Menunggu Verifikasi.

### Catatan operasional
- Nama bank dan rekening tetap SeaBank atas nama Ahmad Sopian sesuai informasi yang diberikan pemilik website.
- Sistem ini mencatat konfirmasi transfer; sistem tidak membaca mutasi bank dan tidak memverifikasi transfer otomatis. Admin wajib mencocokkan mutasi rekening sebelum memilih Terverifikasi.
- Bukti transfer dapat diminta/dikirimkan secara terpisah melalui WhatsApp Admin. Jangan meminta PIN, OTP, atau kata sandi bank.
- URL Worker disimpan di localStorage browser pada domain GitHub Pages; masukkan sekali pada dashboard admin.
- Tetap menggunakan Cloudflare Workers dan D1 free tier selama pemakaian berada dalam batas kuota gratis Cloudflare. Tidak ada payment gateway berbayar yang ditambahkan.
