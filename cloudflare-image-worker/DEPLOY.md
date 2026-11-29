# NamiRayDigitals Image Engine — Cloudflare Workers AI

Backend image generation untuk modul Free AI Generator. Frontend tetap di GitHub Pages; model gambar berjalan melalui Cloudflare Workers AI.

## Batas gratis

Cloudflare Workers AI saat ini mencantumkan alokasi gratis 10.000 Neurons per hari pada Workers Free. Jika alokasi harian habis, request dapat gagal sampai kuota reset. Ketentuan dan kuota dapat berubah. Tidak ada jaminan generasi tanpa batas.

Model: `@cf/black-forest-labs/flux-1-schnell`.

## Deploy melalui dashboard Cloudflare

1. Masuk ke Cloudflare Dashboard dan buat Worker bernama `namiraydigitals-image-engine`.
2. Buka Edit Code, ganti isi file Worker dengan isi `index.js` dari folder ini, lalu Deploy.
3. Pada Settings → Bindings → Add → Workers AI, buat binding dengan variable name `AI`.
4. Pada Settings → Variables and Secrets, buat secret bernama `NRD_ACCESS_KEY`. Isi dengan kata sandi acak yang panjang. Jangan kirimkan secret ini ke siapa pun.
5. Simpan dan deploy ulang.
6. Catat URL Worker, misalnya `https://namiraydigitals-image-engine.<subdomain>.workers.dev`.

## Sambungkan ke NamiRayDigitals

1. Buka Workspace → AI Generator.
2. Isi URL Worker dan secret yang sama pada bagian Koneksi Image Engine.
3. Tekan Simpan Koneksi, lalu Periksa Koneksi.
4. Jika status tersambung, isi prompt dan tekan Generate Image.

## Catatan fitur model

FLUX.1 schnell mendukung prompt, seed, dan steps. Endpoint menerapkan rasio serta negative prompt sebagai instruksi teks, bukan parameter resolusi terpisah. Model dapat mengabaikan sebagian arahan rasio/negative prompt. Untuk tahap ini, hasil akan ditampilkan langsung pada halaman generator dan dapat diunduh.

## Keamanan

- Worker menerima request hanya dari origin GitHub Pages NamiRayDigitals.
- Endpoint gambar juga memerlukan secret `NRD_ACCESS_KEY`.
- Jangan menaruh Cloudflare API Token atau Account ID di frontend.
- Secret akses yang dimasukkan ke browser tersimpan di localStorage perangkat itu. Gunakan secret khusus untuk aplikasi ini, bukan password akun Cloudflare.
- Jika Worker dibagikan ke publik, tambahkan rate limiting sebelum penggunaan luas.
