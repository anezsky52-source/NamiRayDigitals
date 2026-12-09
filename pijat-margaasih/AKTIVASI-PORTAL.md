# Aktivasi Portal Staf & Database Pasien Pijat Margaasih

## Status
- `database/schema-pasien.sql`: skema D1 dan 9 akun awal sudah disiapkan.
- `worker/patient-api.js`: API login, sesi, ubah/reset password, daftar pasien, dan pembatasan akses terapis.
- `portal-staf.html`: halaman login dan pengelolaan pasien.
- Link Login Staf sudah ditambahkan ke navigasi website.

**Belum aktif di website publik sampai migrasi D1 dijalankan dan kode Worker digabungkan/deploy.** Jangan mengganti Worker pembayaran yang sedang berjalan dengan file ini secara langsung karena Worker lama juga melayani endpoint pembayaran.

## 1. Jalankan migrasi D1
Cloudflare Dashboard → Workers & Pages → D1 → pilih database yang dipakai Pijat Margaasih → Console.
Jalankan seluruh isi `database/schema-pasien.sql` satu kali.

## 2. Gabungkan kode Worker dengan Worker yang sudah ada
Buka Worker `pijat-margaasih-api` yang sudah digunakan untuk pembayaran.
Simpan salinan kode Worker saat ini terlebih dahulu.
Gabungkan handler dari `worker/patient-api.js` ke Worker yang sama, dengan mempertahankan semua endpoint pembayaran lama (`/api/payments`, `/api/admin/payments`, verifikasi, dan lainnya). File ini adalah modul Worker mandiri, bukan pengganti aman untuk kode pembayaran lama.
Pastikan binding D1 bernama `DB` menunjuk ke database Pijat Margaasih.
Tambahkan secret Worker bernama `PM_SETUP_SECRET` dengan nilai acak panjang. Jangan masukkan secret ini ke GitHub atau halaman publik.
Atur variable `ALLOWED_ORIGIN` menjadi `https://anezsky52-source.github.io`.
Deploy Worker setelah penggabungan dan uji endpoint `/api/health`.

## 3. Buat password awal 9 akun
Setelah migrasi dan deploy, panggil endpoint satu kali:
`POST https://URL-WORKER/api/setup/initialize`
JSON body harus berisi `setup_secret` (nilai secret Worker) dan object `passwords` dengan key username:
`rayvan`, `ahmad.sopian`, `enden.priatna`, `tubagus.karaeng`, `heri.alghifari`, `ilham.al.diannosa`, `ahmad.syarifatulloh`, `kusnadi`, `deden.saepudin`.
Setiap password minimal 12 karakter. Password diproses PBKDF2 210.000 iterasi dan tidak disimpan sebagai teks biasa.
Jangan kirim setup secret atau password melalui chat/grup. Berikan password masing-masing kepada pemilik akun secara pribadi. Endpoint inisialisasi hanya dapat berhasil satu kali.

## 4. Buka portal
`https://anezsky52-source.github.io/NamiRayDigitals/pijat-margaasih/portal-staf.html`
Masukkan URL Worker yang sama. Admin dapat melihat seluruh pasien dan mengatur ulang password akun. Terapis hanya dapat melihat dan menambah pasien yang ditugaskan kepadanya.

## Privasi
Data pasien adalah data pribadi. Batasi akses ke staf yang berwenang, gunakan perangkat pribadi, logout setelah selesai, dan jangan memasukkan informasi kesehatan yang tidak diperlukan. Buat kebijakan retensi/penghapusan data dan persetujuan pasien sebelum penggunaan operasional.
