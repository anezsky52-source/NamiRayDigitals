# NamiRayDigitals AI Production Bot

Telegram bot backend terpisah untuk NamiRayDigitals. Folder ini tidak mengubah file website/Studio yang sudah ada.

## Fase 0.1 — fondasi bot

Menu awal:
- Text ke Video
- Prompt Gambar
- Foto ke Video
- 3 Foto ke Video
- Motion Control
- Pengisi Suara
- Konsep Musik
- Multi-Scene Film
- Iklan Otomatis
- Konten Otomatis
- Character DNA
- Storyboard

Versi ini sudah menangani /start, /menu, /help, tombol inline, dan penyusunan konsep/prompt berbasis template lokal. Tidak membutuhkan API AI berbayar. Ini belum melakukan rendering gambar, audio, atau video secara langsung.

## Arsitektur gratis

- Telegram Bot API: antarmuka percakapan.
- Cloudflare Workers Free: webhook HTTPS dan backend JavaScript.
- Tidak memakai API AI berbayar pada fase awal.
- Website NamiRayDigitals tetap berdiri sendiri; integrasi Studio dilakukan pada fase berikutnya.

Cloudflare Workers Free memiliki kuota dan batas penggunaan. Batas resmi dapat berubah; cek dokumentasi sebelum deployment:
https://developers.cloudflare.com/workers/platform/limits/

## Persiapan akun dan token

1. Di Telegram, buka akun resmi BotFather: https://t.me/BotFather
2. Kirim /newbot, tentukan nama dan username bot.
3. Simpan token bot secara privat. Jangan kirim token ke chat ini dan jangan commit ke GitHub.
4. Buat akun Cloudflare Free dan buka Workers & Pages.
5. Install Node.js 18+ dan Wrangler pada komputer:
   `npm install -g wrangler`
6. Masuk:
   `npx wrangler login`
7. Dari folder `telegram-bot`, tambahkan tiga secret:
   `npx wrangler secret put TELEGRAM_BOT_TOKEN`
   `npx wrangler secret put WEBHOOK_PATH`
   `npx wrangler secret put TELEGRAM_WEBHOOK_SECRET`

   Gunakan nilai acak yang panjang untuk WEBHOOK_PATH dan TELEGRAM_WEBHOOK_SECRET. Simpan keduanya dengan aman.

8. Deploy:
   `npx wrangler deploy`

9. Catat URL Worker, misalnya `https://namiraydigitals-telegram-bot.<akun>.workers.dev`.

10. Daftarkan webhook. Ganti placeholder di bawah dengan nilai milikmu; jangan publikasikan token:
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=<WORKER_URL>/webhook/<WEBHOOK_PATH>&secret_token=<TELEGRAM_WEBHOOK_SECRET>`

11. Buka URL `<WORKER_URL>/health`. Jika sukses, respons berisi `ok: true`.
12. Buka bot Telegram dan kirim /start.

## Alur penggunaan

Pilih fitur → balas pesan instruksi Minami dengan ide → bot menyusun prompt → kembali ke menu.

## Roadmap

- 0.1: menu Telegram, perintah dasar, prompt builder lokal.
- 0.2: penyimpanan proyek, riwayat, ekspor prompt, pengaturan pengguna.
- 0.3: analisis cerita dan pembangkitan storyboard/Character DNA dengan model open-source yang dijalankan sendiri atau layanan gratis yang benar-benar tersedia.
- 0.4: integrasi pipeline gambar/audio/video open-source. Rendering memerlukan perangkat/GPU; jangan menganggap hosting Worker dapat menjalankan model video.
- 1.0: sinkronisasi pilihan proyek dengan NamiRayDigitals Studio melalui endpoint aman.

## Keamanan

- Jangan pernah mengirim token BotFather ke siapa pun.
- Jangan menaruh token di source code atau repository.
- Jangan gunakan endpoint webhook tanpa secret.
- Batasi akses bot sebelum membuka penggunaan publik secara luas.
- Jangan masukkan data pribadi sensitif ke prompt.
