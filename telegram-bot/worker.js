const FEATURES = {
  text_video: "Text ke Video",
  image: "Membuat Gambar / Prompt Gambar",
  photo_video: "Foto ke Video",
  three_photo: "3 Foto ke Video",
  motion: "Motion Control",
  voice: "Pengisi Suara",
  music: "Membuat Lagu",
  multiscene: "Multi-Scene Film",
  ads: "Buat Iklan Otomatis",
  content: "Buat Konten Otomatis",
  dna: "Character DNA",
  storyboard: "Storyboard Otomatis"
};

const MENU = [
  [{ text: "✍️ Teks ke Video", callback_data: "f:text_video" }, { text: "🖼️ Membuat Gambar", callback_data: "f:image" }],
  [{ text: "📸 Foto ke Video", callback_data: "f:photo_video" }, { text: "🧩 3 Foto ke Video", callback_data: "f:three_photo" }],
  [{ text: "🎥 Motion Control", callback_data: "f:motion" }, { text: "🎙️ Pengisi Suara", callback_data: "f:voice" }],
  [{ text: "🎵 Membuat Lagu", callback_data: "f:music" }, { text: "🎬 Multi-Scene Film", callback_data: "f:multiscene" }],
  [{ text: "📢 Iklan Otomatis", callback_data: "f:ads" }, { text: "✍️ Konten Otomatis", callback_data: "f:content" }],
  [{ text: "🧬 Character DNA", callback_data: "f:dna" }, { text: "📋 Storyboard", callback_data: "f:storyboard" }]
];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });
}

async function telegram(env, method, payload) {
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!result.ok) console.error("Telegram API error", method, result.description);
  return result;
}

async function showMenu(chatId, env, firstName = "Creator") {
  const greeting = `Halo ${firstName}! 👋\n\nSelamat datang di NamiRayDigitals AI Production Bot.\n\nSaya Minami, asisten produksi AI kamu. Pilih fitur di bawah ini atau kirim /help.\n\nCreate • Generate • Inspire`;
  return telegram(env, "sendMessage", {
    chat_id: chatId,
    text: greeting,
    reply_markup: { inline_keyboard: MENU }
  });
}

async function askFeature(chatId, feature, env) {
  const name = FEATURES[feature] || "Produksi AI";
  const message = `✨ MODE: ${name}\nKODE FITUR: [NRD:${feature}]\n\nKirim ide, cerita, atau deskripsi yang ingin kamu produksi dengan membalas pesan ini (gunakan fitur Reply).\n\nMinami akan menyusun konsep dan prompt produksi. Untuk menjaga konsistensi, sertakan detail karakter atau referensi yang sudah kamu miliki.\n\nCatatan: versi awal membuat naskah/prompt. Rendering gambar, suara, dan video langsung akan ditambahkan setelah mesin generasi gratis yang sesuai tersedia.`;
  return telegram(env, "sendMessage", {
    chat_id: chatId,
    text: message,
    reply_markup: { force_reply: true, selective: true }
  });
}

function clean(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}

function sceneBreakdown(idea, count = 5) {
  const labels = [
    "PEMBUKAAN — perkenalkan lokasi, suasana, dan tokoh utama",
    "PEMICU — tampilkan tujuan atau masalah yang dihadapi tokoh",
    "KONFLIK — tingkatkan ketegangan melalui aksi dan reaksi",
    "KLIMAKS — hadirkan momen paling kuat secara visual dan emosional",
    "PENUTUP — berikan resolusi atau akhir yang mengundang kelanjutan"
  ];
  return Array.from({ length: count }, (_, i) =>
    `SCENE ${i + 1}\nFungsi adegan: ${labels[i % labels.length]}\nDasar cerita: ${idea}\nArahan visual: live-action sinematik realistis, pencahayaan terarah, detail lingkungan alami, gerak kamera halus dan terkontrol.\nKontinuitas: pertahankan wajah, usia, rambut, kostum, proporsi tubuh, suara, dan properti karakter secara konsisten.\nPrompt video: gambarkan satu rangkaian aksi yang jelas, gerakan tubuh natural, ekspresi tidak berlebihan, kamera mengikuti aksi tanpa mengubah identitas karakter.`
  ).join("\n\n");
}

function buildProduction(feature, rawIdea) {
  const idea = clean(rawIdea);
  const header = "NAMIRAYDIGITALS PRODUCTION • CREATE — GENERATE — INSPIRE";
  const continuity = "ATURAN KONTINUITAS WAJIB: identitas wajah, bentuk tubuh, rambut, kostum, usia, warna, suara, dan properti karakter harus sama pada seluruh adegan. Jangan menambahkan teks, watermark, atau karakter baru yang tidak diminta.";
  if (feature === "multiscene" || feature === "storyboard") {
    return `${header}\nMODE: ${FEATURES[feature]}\nIDE: ${idea}\n\nKONSEP CERITA\nKembangkan ide menjadi cerita dengan pembukaan, konflik, klimaks, dan penutup.\n\n${sceneBreakdown(idea)}\n\n${continuity}\n\nFORMAT: 16:9 (ubah sesuai kebutuhan). Durasi tiap scene disesuaikan dengan kebutuhan cerita.`;
  }
  const templates = {
    text_video: `MODE: TEXT TO VIDEO\nIDE: ${idea}\n\nBuat prompt video sinematik yang menjelaskan subjek, aksi, lokasi, waktu, pencahayaan, suasana, komposisi, pergerakan kamera, dan detail realistis. Satu adegan harus memiliki satu aksi utama yang mudah dibaca.\n\n${continuity}`,
    image: `MODE: IMAGE PROMPT\nIDE: ${idea}\n\nPROMPT GAMBAR: Buat komposisi sinematik dengan subjek jelas, anatomi natural, tekstur realistis, pencahayaan fisik masuk akal, detail lingkungan, kedalaman ruang, dan framing yang disengaja.\nNEGATIVE PROMPT: wajah berubah, anatomi cacat, jari berlebih, objek melayang, tekstur plastik, kulit terlalu halus, tulisan acak, watermark, blur berlebihan.\n\n${continuity}`,
    photo_video: `MODE: PHOTO TO VIDEO\nREFERENSI: gunakan foto yang diunggah sebagai sumber identitas utama.\nARAHAN: ${idea}\n\nGerakkan hanya bagian yang relevan secara natural. Pertahankan wajah, pakaian, komposisi, dan latar utama dari foto. Hindari morphing, perubahan wajah, dan gerakan kamera yang merusak framing.\n\n${continuity}`,
    three_photo: `MODE: 3 FOTO KE VIDEO\nKONSEP: ${idea}\n\nGunakan tiga foto sebagai tiga tahap visual berurutan: pembuka, perkembangan aksi, dan penutup. Buat transisi halus tanpa mengubah identitas subjek. Pertahankan warna, kostum, dan arah gerak agar kontinuitas terjaga.\n\n${continuity}`,
    motion: `MODE: MOTION CONTROL\nGERAKAN YANG DIINGINKAN: ${idea}\n\nJadikan referensi gerakan sebagai panduan koreografi tubuh. Pertahankan identitas visual karakter, anatomi, pakaian, dan lokasi. Gerakan harus memiliki timing, keseimbangan, kontak kaki dengan lantai, dan momentum yang realistis.\n\n${continuity}`,
    voice: `MODE: PENGISI SUARA\nNASKAH / ARAHAN: ${idea}\n\nArahan suara: bahasa Indonesia natural, artikulasi jelas, intonasi sesuai emosi, tempo percakapan manusia, jeda wajar, tanpa suara robotik. Pertahankan karakter suara yang sama untuk tokoh yang sama.`,
    music: `MODE: KONSEP MUSIK\nIDE: ${idea}\n\nBuat brief musik orisinal: genre, suasana, tempo, instrumen, dinamika, struktur intro-bait-klimaks-outro, dan arahan mixing. Jangan meniru melodi atau lirik karya berhak cipta.`,
    ads: `MODE: IKLAN OTOMATIS\nPRODUK / LAYANAN: ${idea}\n\nSusun konsep iklan dengan hook 3 detik, masalah pelanggan, manfaat yang dapat dibuktikan, ajakan bertindak, naskah narasi, shot list, caption, dan hashtag. Hindari klaim yang tidak terverifikasi.`,
    content: `MODE: KONTEN OTOMATIS\nTOPIK: ${idea}\n\nBuat paket konten: 3 ide konten, hook, naskah singkat, arahan visual, caption, CTA, dan hashtag relevan. Gunakan bahasa Indonesia yang jelas dan menarik.`,
    dna: `MODE: CHARACTER DNA SHEET\nKARAKTER: ${idea}\n\nBuat lembar identitas karakter: nama, usia visual, bentuk wajah, mata, hidung, bibir, rambut, warna kulit, tinggi dan proporsi tubuh, kostum utama, aksesori, suara, kepribadian, gestur khas, serta larangan perubahan identitas. Jika ada foto referensi, foto tersebut menjadi acuan utama dan jangan menebak detail yang tidak terlihat.`
  };
  return `${header}\n\n${templates[feature] || templates.text_video}\n\n\nCATATAN PRODUKSI\nVersi bot ini menyusun konsep dan prompt. Hasil gambar/audio/video memerlukan mesin rendering terpisah.`;
}

async function handleMessage(message, env) {
  const chatId = message.chat?.id;
  if (!chatId) return;
  const text = message.text || "";
  if (text.startsWith("/start")) return showMenu(chatId, env, message.from?.first_name || "Creator");
  if (text.startsWith("/menu")) return showMenu(chatId, env, message.from?.first_name || "Creator");
  if (text.startsWith("/help")) {
    return telegram(env, "sendMessage", { chat_id: chatId, text: "Cara menggunakan:\n1. Pilih fitur dari /menu.\n2. Balas pesan instruksi Minami dengan ide/cerita.\n3. Minami menyusun konsep dan prompt.\n\nPerintah: /start, /menu, /help.\n\nUntuk saat ini bot membuat teks dan prompt; rendering media langsung belum aktif." });
  }
  const replyText = message.reply_to_message?.text || "";
  const match = replyText.match(/MODE: ([^\n]+)/);
  if (match && text) {
    const feature = Object.keys(FEATURES).find(key => FEATURES[key] === match[1].trim()) || "text_video";
    const output = buildProduction(feature, text);
    return telegram(env, "sendMessage", {
      chat_id: chatId,
      text: output.length > 3900 ? output.slice(0, 3900) + "\n\n[Output dipotong. Minta Minami membagi hasil menjadi bagian berikutnya.]" : output,
      reply_markup: { inline_keyboard: [[{ text: "⬅️ Kembali ke Menu", callback_data: "menu" }]] }
    });
  }
  return telegram(env, "sendMessage", {
    chat_id: chatId,
    text: "Aku siap membantu produksi kontenmu. Pilih fitur terlebih dahulu melalui /menu, lalu balas pesan instruksi Minami dengan ide kamu."
  });
}

async function handleCallback(query, env) {
  const chatId = query.message?.chat?.id;
  if (!chatId) return;
  await telegram(env, "answerCallbackQuery", { callback_query_id: query.id });
  if (query.data === "menu") return showMenu(chatId, env, query.from?.first_name || "Creator");
  if (query.data?.startsWith("f:")) return askFeature(chatId, query.data.slice(2), env);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "NamiRayDigitals AI Production Bot", version: "0.1.0" });
    }
    if (request.method !== "POST" || url.pathname !== `/webhook/${env.WEBHOOK_PATH}`) {
      return new Response("Not found", { status: 404 });
    }
    if (!env.TELEGRAM_BOT_TOKEN || !env.WEBHOOK_PATH) return json({ ok: false, error: "Missing secrets" }, 500);
    const secretHeader = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (env.TELEGRAM_WEBHOOK_SECRET && secretHeader !== env.TELEGRAM_WEBHOOK_SECRET) {
      return new Response("Forbidden", { status: 403 });
    }
    try {
      const update = await request.json();
      if (update.message) await handleMessage(update.message, env);
      else if (update.callback_query) await handleCallback(update.callback_query, env);
      return json({ ok: true });
    } catch (error) {
      console.error("Webhook error", error);
      return json({ ok: false }, 500);
    }
  }
};
