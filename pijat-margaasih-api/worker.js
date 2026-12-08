const ALLOWED_ORIGIN = "https://anezsky52-source.github.io";
const SESSION_HOURS = 12;
const PBKDF2_ITERATIONS = 310000;

function json(data, status = 200, origin = ALLOWED_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "access-control-allow-headers": "Content-Type, Authorization",
      "vary": "Origin"
    }
  });
}
function b64(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s);
}
function unb64(value) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}
async function sha256(value) {
  return b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
async function derivePassword(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unb64(salt), iterations: PBKDF2_ITERATIONS }, key, 256);
  return b64(bits);
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return b64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function validPassword(p) { return typeof p === "string" && p.length >= 12 && p.length <= 128; }
async function audit(db, actor, action, type = null, target = null) {
  await db.prepare("INSERT INTO audit_logs (id,actor_user_id,action,target_type,target_id) VALUES (?,?,?,?,?)")
    .bind(crypto.randomUUID(), actor || null, action, type, target).run();
}
async function currentUser(request, env) {
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(
    "SELECT u.id,u.username,u.display_name,u.role,u.is_active,s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?"
  ).bind(tokenHash).first();
  if (!row || !row.is_active || Date.parse(row.expires_at) <= Date.now()) return null;
  return row;
}
async function issueSession(db, userId) {
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_HOURS * 3600000).toISOString();
  await db.prepare("INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,?)")
    .bind(crypto.randomUUID(), userId, await sha256(token), expires).run();
  return { token, expires_at: expires };
}
async function handle(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (origin !== ALLOWED_ORIGIN) return json({ error: "Origin tidak diizinkan." }, 403, ALLOWED_ORIGIN);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "access-control-allow-origin": ALLOWED_ORIGIN,
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "Content-Type, Authorization",
    "vary": "Origin"
  }});
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (!env.DB) return json({ error: "Database belum terhubung." }, 503);
  // Public payment submission: no login required for customers.
  if (request.method === "POST" && path === "/api/payments") {
    const body = await request.json().catch(() => ({}));
    const category = String(body.category || "").trim();
    const payerName = String(body.payer_name || "").trim().slice(0, 100);
    const payerPhone = String(body.payer_phone || "").trim().slice(0, 30);
    const amount = Number(body.amount);
    const transferDate = String(body.transfer_date || "").trim();
    const reference = String(body.reference_code || "").trim().slice(0, 100);
    const note = String(body.note || "").trim().slice(0, 500);
    if (!["Pembayaran Admin", "Komitmen", "ZIS"].includes(category))
      return json({ error: "Kategori pembayaran tidak valid." }, 400);
    if (payerName.length < 2 || !Number.isSafeInteger(amount) || amount < 1000 || amount > 1000000000)
      return json({ error: "Nama pengirim dan nominal transfer yang valid wajib diisi." }, 400);
    if (payerPhone && !/^[+0-9() -]{8,30}$/.test(payerPhone))
      return json({ error: "Nomor WhatsApp tidak valid." }, 400);
    if (transferDate && !/^\\d{4}-\\d{2}-\\d{2}$/.test(transferDate))
      return json({ error: "Tanggal transfer tidak valid." }, 400);
    const id = crypto.randomUUID();
    const paymentCode = "PM-" + Date.now().toString(36).toUpperCase() + "-" + crypto.getRandomValues(new Uint8Array(3)).reduce((s,b)=>s+b.toString(16).padStart(2,"0"),"").toUpperCase();
    await env.DB.prepare("INSERT INTO payment_transactions (id,payment_code,category,payer_name,payer_phone,amount,transfer_date,reference_code,note) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(id,paymentCode,category,payerName,payerPhone || null,amount,transferDate || null,reference || null,note || null).run();
    await audit(env.DB, null, "payment_submitted", "payment", id);
    return json({ success: true, id, payment_code: paymentCode, status: "pending", message: "Konfirmasi pembayaran berhasil dicatat. Simpan kode transaksi Anda." }, 201);
  }
  if (request.method === "POST" && path === "/api/setup-admin") {
    if (!env.INITIAL_ADMIN_SETUP_KEY || request.headers.get("X-Setup-Key") !== env.INITIAL_ADMIN_SETUP_KEY)
      return json({ error: "Kunci setup tidak valid." }, 403);
    const body = await request.json().catch(() => ({}));
    if (!body.username || !body.display_name || !validPassword(body.password))
      return json({ error: "Isi username, nama, dan password minimal 12 karakter." }, 400);
    const exists = await env.DB.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").first();
    if (exists) return json({ error: "Super Admin sudah dibuat. Setup awal telah dikunci." }, 409);
    const id = crypto.randomUUID(), salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await derivePassword(body.password, salt);
    await env.DB.prepare("INSERT INTO users (id,username,display_name,role,password_hash,password_salt,is_active) VALUES (?,?,?,'admin',?,?,1)")
      .bind(id, String(body.username).trim(), String(body.display_name).trim(), hash, salt).run();
    await audit(env.DB, id, "admin_bootstrap", "user", id);
    return json({ success: true, message: "Akun Super Admin berhasil dibuat. Hapus secret setup setelah ini." }, 201);
  }
  if (request.method === "POST" && path === "/api/login") {
    const body = await request.json().catch(() => ({}));
    const user = await env.DB.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE").bind(String(body.username || "").trim()).first();
    if (!user || !user.is_active || !user.password_hash || !user.password_salt)
      return json({ error: "Username atau password salah." }, 401);
    const check = await derivePassword(String(body.password || ""), user.password_salt);
    if (check !== user.password_hash) return json({ error: "Username atau password salah." }, 401);
    const session = await issueSession(env.DB, user.id);
    await audit(env.DB, user.id, "login", "session", null);
    return json({ success: true, token: session.token, expires_at: session.expires_at,
      user: { id: user.id, username: user.username, display_name: user.display_name, role: user.role } });
  }
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sesi tidak valid atau sudah berakhir. Silakan login kembali." }, 401);
  if (request.method === "GET" && path === "/api/me")
    return json({ user: { id: user.id, username: user.username, display_name: user.display_name, role: user.role } });
  if (request.method === "POST" && path === "/api/logout") {
    const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha256(token)).run();
    await audit(env.DB, user.id, "logout", "session", null);
    return json({ success: true });
  }
  if (path === "/api/admin/payments" && user.role === "admin" && request.method === "GET") {
    const status = url.searchParams.get("status") || "";
    const category = url.searchParams.get("category") || "";
    let query = "SELECT p.*,u.display_name AS reviewer_name FROM payment_transactions p LEFT JOIN users u ON u.id=p.reviewed_by_user_id WHERE 1=1";
    const params = [];
    if (["pending","verified","rejected"].includes(status)) { query += " AND p.status=?"; params.push(status); }
    if (["Pembayaran Admin","Komitmen","ZIS"].includes(category)) { query += " AND p.category=?"; params.push(category); }
    query += " ORDER BY CASE p.status WHEN 'pending' THEN 0 WHEN 'verified' THEN 1 ELSE 2 END, p.created_at DESC LIMIT 500";
    const result = await env.DB.prepare(query).bind(...params).all();
    return json({ payments: result.results });
  }
  const paymentStatusMatch = path.match(/^\\/api\\/admin\\/payments\\/([\\w-]+)\\/status$/);
  if (request.method === "PATCH" && paymentStatusMatch && user.role === "admin") {
    const body = await request.json().catch(() => ({}));
    if (!["pending","verified","rejected"].includes(body.status))
      return json({ error: "Status harus pending, verified, atau rejected." }, 400);
    const payment = await env.DB.prepare("SELECT id FROM payment_transactions WHERE id=?").bind(paymentStatusMatch[1]).first();
    if (!payment) return json({ error: "Transaksi tidak ditemukan." }, 404);
    await env.DB.prepare("UPDATE payment_transactions SET status=?,admin_note=?,reviewed_by_user_id=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
      .bind(body.status,String(body.admin_note || "").trim().slice(0,500) || null,user.id,payment.id).run();
    await audit(env.DB, user.id, "payment_status_" + body.status, "payment", payment.id);
    return json({ success: true, status: body.status });
  }
  if (path === "/api/admin/users" && user.role === "admin") {
    if (request.method === "GET") {
      const result = await env.DB.prepare("SELECT id,username,display_name,role,is_active,created_at FROM users ORDER BY role,display_name").all();
      return json({ users: result.results });
    }
    if (request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      if (!body.username || !body.display_name || !validPassword(body.password))
        return json({ error: "Username, nama, dan password minimal 12 karakter wajib diisi." }, 400);
      const id = crypto.randomUUID(), salt = b64(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await derivePassword(body.password, salt);
      try {
        await env.DB.prepare("INSERT INTO users (id,username,display_name,role,password_hash,password_salt,is_active) VALUES (?,?,?,'therapist',?,?,1)")
          .bind(id, String(body.username).trim(), String(body.display_name).trim(), hash, salt).run();
      } catch { return json({ error: "Username sudah digunakan atau data tidak valid." }, 409); }
      await audit(env.DB, user.id, "therapist_created", "user", id);
      return json({ success: true, id }, 201);
    }
  }
  const resetMatch = path.match(/^\/api\/admin\/users\/([\w-]+)\/reset-password$/);
  if (request.method === "POST" && resetMatch && user.role === "admin") {
    const body = await request.json().catch(() => ({}));
    if (!validPassword(body.password)) return json({ error: "Password baru minimal 12 karakter." }, 400);
    const target = await env.DB.prepare("SELECT id,role FROM users WHERE id=?").bind(resetMatch[1]).first();
    if (!target || target.role === "admin") return json({ error: "Akun tidak ditemukan atau tidak dapat diubah." }, 404);
    const salt = b64(crypto.getRandomValues(new Uint8Array(16))), hash = await derivePassword(body.password, salt);
    await env.DB.prepare("UPDATE users SET password_hash=?,password_salt=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(hash,salt,target.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(target.id).run();
    await audit(env.DB, user.id, "therapist_password_reset", "user", target.id);
    return json({ success: true });
  }
  if (path === "/api/admin/users/disable" && request.method === "POST" && user.role === "admin") {
    const body = await request.json().catch(() => ({}));
    if (!body.user_id) return json({ error: "user_id wajib diisi." }, 400);
    await env.DB.prepare("UPDATE users SET is_active=0 WHERE id=? AND role='therapist'").bind(body.user_id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(body.user_id).run();
    await audit(env.DB, user.id, "therapist_disabled", "user", body.user_id);
    return json({ success: true });
  }
  if (path === "/api/patients" && user.role === "therapist" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT id,patient_name,phone,gender,age,address,service_type,visit_date,complaint,notes,created_at FROM patients WHERE owner_user_id=? ORDER BY created_at DESC")
      .bind(user.id).all();
    return json({ patients: result.results });
  }
  if (path === "/api/patients" && user.role === "therapist" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    if (!body.patient_name) return json({ error: "Nama pasien wajib diisi." }, 400);
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO patients (id,owner_user_id,patient_name,phone,gender,age,address,service_type,visit_date,complaint,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id,user.id,String(body.patient_name).trim(),body.phone||null,body.gender||null,body.age||null,body.address||null,body.service_type||null,body.visit_date||null,body.complaint||null,body.notes||null).run();
    await audit(env.DB, user.id, "patient_created", "patient", id);
    return json({ success: true, id }, 201);
  }
  if (path === "/api/admin/patients" && user.role === "admin" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT p.*,u.display_name AS therapist_name FROM patients p JOIN users u ON u.id=p.owner_user_id ORDER BY p.created_at DESC").all();
    return json({ patients: result.results });
  }
  if (path === "/api/admin/audit" && user.role === "admin" && request.method === "GET") {
    const result = await env.DB.prepare("SELECT a.*,u.display_name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id ORDER BY a.created_at DESC LIMIT 300").all();
    return json({ logs: result.results });
  }
  return json({ error: "Endpoint tidak ditemukan atau akses ditolak." }, 404);
}
export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (error) { console.error("API error:", error); return json({ error: "Terjadi kesalahan server." }, 500); }
  }
};
