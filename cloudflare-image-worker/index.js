const ALLOWED_ORIGIN = "https://anezsky52-source.github.io";
const MODEL = "@cf/black-forest-labs/flux-1-schnell";

function cors(origin) {
  const allowed = origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-NRD-Access-Key",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = cors(origin);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (origin && origin !== ALLOWED_ORIGIN) return json({ error: "Origin tidak diizinkan." }, 403, headers);

    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/api/health") {
      return json({ ok: true, service: "NamiRayDigitals Image Engine", model: MODEL }, 200, headers);
    }
    if (request.method !== "POST" || url.pathname !== "/api/image") {
      return json({ error: "Endpoint tidak ditemukan. Gunakan POST /api/image." }, 404, headers);
    }

    const expected = env.NRD_ACCESS_KEY;
    const supplied = request.headers.get("X-NRD-Access-Key") || "";
    if (!expected || supplied.length !== expected.length || supplied !== expected) {
      return json({ error: "Kunci akses tidak valid atau belum dikonfigurasi di Cloudflare Worker." }, 401, headers);
    }

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Format JSON tidak valid." }, 400, headers); }

    const prompt = String(body.prompt || "").trim();
    if (!prompt) return json({ error: "Prompt gambar wajib diisi." }, 400, headers);
    if (prompt.length > 2048) return json({ error: "Prompt maksimal 2.048 karakter." }, 400, headers);

    const negative = String(body.negative_prompt || "").trim().slice(0, 700);
    const ratioHints = {
      "16:9": "wide horizontal landscape composition, cinematic widescreen framing",
      "9:16": "vertical portrait composition, tall full-body framing",
      "4:3": "horizontal 4:3 composition",
      "3:2": "horizontal 3:2 composition",
      "1:1": "square composition"
    };
    const ratio = String(body.aspect_ratio || "1:1");
    const finalPrompt = [
      prompt,
      ratioHints[ratio] || ratioHints["1:1"],
      negative ? "Avoid these visual elements: " + negative : ""
    ].filter(Boolean).join(". ");

    const seedValue = Number(body.seed);
    const seed = Number.isInteger(seedValue) && seedValue >= 0 && seedValue <= 2147483647
      ? seedValue : Math.floor(Math.random() * 2147483647);
    const steps = Math.max(1, Math.min(8, Number(body.steps) || 4));

    try {
      const result = await env.AI.run(MODEL, { prompt: finalPrompt, seed, steps });
      if (!result || !result.image) throw new Error("Model tidak mengembalikan data gambar.");
      return json({
        ok: true,
        model: MODEL,
        seed,
        image_data_url: "data:image/jpeg;charset=utf-8;base64," + result.image,
        note: "FLUX.1 schnell menerima prompt, seed, dan steps. Rasio dan negative prompt diterapkan sebagai arahan teks."
      }, 200, headers);
    } catch (error) {
      return json({ error: "Gagal membuat gambar: " + (error && error.message ? error.message : "kesalahan model") }, 502, headers);
    }
  }
};
