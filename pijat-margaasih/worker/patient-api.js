/**
 * Pijat Margaasih patient API — Cloudflare Worker + D1
 * Bind D1 database as env.DB. Set env.PM_SETUP_SECRET as a Worker secret.
 * Deploy as a separate Worker first; do not replace the existing payment Worker
 * until its current source has been merged to preserve payment endpoints.
 */
const cors = (origin, env) => {
  const allowed = (env.ALLOWED_ORIGIN || "https://anezsky52-source.github.io").split(",").map(x=>x.trim());
  const value = allowed.includes(origin) ? origin : allowed[0];
  return {"Access-Control-Allow-Origin":value,"Access-Control-Allow-Methods":"GET,POST,PATCH,DELETE,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization","Access-Control-Max-Age":"86400","Vary":"Origin"};
};
const json = (data,status=200,headers={}) => new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers}});
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const hex = b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
async function digest(s){return hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));}
const PBKDF2_ITERATIONS = 100000;
async function passwordHash(password,salt=b64(crypto.getRandomValues(new Uint8Array(16)))){
 const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:PBKDF2_ITERATIONS,hash:"SHA-256"},key,256);
 return "pbkdf2$"+PBKDF2_ITERATIONS+"$"+salt+"$"+b64(bits);
}
async function verifyPassword(password,stored){
 const p=String(stored||"").split("$"); if(p.length!==4||p[0]!=="pbkdf2")return false;
 const iterations=Number(p[1]); if(!Number.isInteger(iterations)||iterations<10000||iterations>PBKDF2_ITERATIONS)return false;
 const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(p[2]),iterations,hash:"SHA-256"},key,256);
 return b64(bits)===p[3];
}
function id(prefix){return prefix+"_"+b64(crypto.getRandomValues(new Uint8Array(15)));}
async function body(req){try{return await req.json()}catch{return {}}}
async function auth(req,env){
 const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
 if(!token)return null;
 const hash=await digest(token);
 return await env.DB.prepare("SELECT u.id,u.username,u.display_name,u.role,u.active FROM pm_sessions s JOIN pm_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.active=1").bind(hash).first();
}
const EXPECTED_USERS=["rayvan","ahmad.sopian","enden.priatna","tubagus.karaeng","heri.alghifari","ilham.al.diannosa","ahmad.syarifatulloh","kusnadi","deden.saepudin"];
async function setupStatus(env){
 const rows=await env.DB.prepare("SELECT username,password_hash FROM pm_users ORDER BY username").all();
 const found=rows.results||[];
 const names=new Set(found.map(x=>x.username));
 const missing=EXPECTED_USERS.filter(x=>!names.has(x));
 const initialized=found.filter(x=>x.password_hash!=="BOOTSTRAP_REQUIRED").length;
 return {total:found.length,expected:EXPECTED_USERS.length,initialized,missing};
}
export default {
 async fetch(req,env){
  const origin=req.headers.get("Origin")||"";
  const headers=cors(origin,env);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  try{
   if(!env.DB)return json({error:"Binding D1 env.DB belum dipasang."},500,headers);
   const url=new URL(req.url),path=url.pathname;
   if(path==="/api/health"&&req.method==="GET")return json({ok:true,service:"pijat-margaasih-patient-api",database:"connected"},200,headers);
   if(path==="/api/setup/status"&&req.method==="GET"){
    const status=await setupStatus(env);
    return json({ok:true,...status},200,headers);
   }
   if(path==="/api/setup/initialize"&&req.method==="POST"){
    if(!env.PM_SETUP_SECRET)return json({error:"Secret PM_SETUP_SECRET belum dipasang di Worker."},503,headers);
    const data=await body(req);
    if(data.setup_secret!==env.PM_SETUP_SECRET)return json({error:"Setup secret tidak cocok."},403,headers);
    const status=await setupStatus(env);
    if(status.missing.length||status.total!==EXPECTED_USERS.length){
     return json({error:"Struktur akun di database belum lengkap.",detail:"Ditemukan "+status.total+" akun; seharusnya 9. Akun yang belum ada: "+(status.missing.join(", ")||"tidak ada")+". Periksa database D1 dan jalankan SQL pada database yang sama dengan binding DB."},409,headers);
    }
    if(status.initialized===EXPECTED_USERS.length){
     return json({error:"Semua 9 akun sudah memiliki password. Gunakan menu reset password admin."},409,headers);
    }
    const accounts=await env.DB.prepare("SELECT id,username FROM pm_users ORDER BY username").all();
    const passwords=data.passwords||{};
    if(accounts.results.some(a=>typeof passwords[a.username]!=="string"||passwords[a.username].length<12)){
     return json({error:"Password untuk seluruh 9 akun wajib dikirim dan minimal 12 karakter."},400,headers);
    }
    const statements=[];
    for(const a of accounts.results){
     const hash=await passwordHash(passwords[a.username]);
     statements.push(env.DB.prepare("UPDATE pm_users SET password_hash=?,must_change_password=1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(hash,a.id));
    }
    await env.DB.batch(statements);
    return json({ok:true,message:"9 akun berhasil diinisialisasi. Simpan kredensial dengan aman."},200,headers);
   }
   if(path==="/api/login"&&req.method==="POST"){
    const d=await body(req),username=String(d.username||"").trim(),password=String(d.password||"");
    if(!username||!password)return json({error:"Username dan password wajib diisi."},400,headers);
    const u=await env.DB.prepare("SELECT * FROM pm_users WHERE username=? COLLATE NOCASE AND active=1").bind(username).first();
    if(!u||!await verifyPassword(password,u.password_hash))return json({error:"Username atau password salah."},401,headers);
    const token=id("pm");const tokenHash=await digest(token);
    await env.DB.prepare("INSERT INTO pm_sessions(token_hash,user_id,expires_at) VALUES(?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now','+12 hours'))").bind(tokenHash,u.id).run();
    return json({token,user:{id:u.id,username:u.username,display_name:u.display_name,role:u.role,must_change_password:!!u.must_change_password}},200,headers);
   }
   const user=await auth(req,env);
   if(path==="/api/logout"&&req.method==="POST"){
    const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
    if(token)await env.DB.prepare("DELETE FROM pm_sessions WHERE token_hash=?").bind(await digest(token)).run();
    return json({ok:true},200,headers);
   }
   if(!user)return json({error:"Silakan login terlebih dahulu."},401,headers);
   if(path==="/api/me"&&req.method==="GET")return json({user},200,headers);
   if(path==="/api/change-password"&&req.method==="POST"){
    const d=await body(req),old=String(d.current_password||""),next=String(d.new_password||"");
    if(next.length<12)return json({error:"Password baru minimal 12 karakter."},400,headers);
    const row=await env.DB.prepare("SELECT password_hash FROM pm_users WHERE id=?").bind(user.id).first();
    if(!await verifyPassword(old,row.password_hash))return json({error:"Password lama salah."},403,headers);
    await env.DB.prepare("UPDATE pm_users SET password_hash=?,must_change_password=0,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(await passwordHash(next),user.id).run();
    await env.DB.prepare("DELETE FROM pm_sessions WHERE user_id=?").bind(user.id).run();
    return json({ok:true,message:"Password berubah. Silakan login kembali."},200,headers);
   }
   if(path==="/api/public/therapist-status"&&req.method==="GET"){
    const rows=await env.DB.prepare("SELECT username,display_name,phone,service_enabled FROM pm_users WHERE role='therapist' ORDER BY display_name").all();
    return json({therapists:(rows.results||[]).map(x=>({username:x.username,display_name:x.display_name,phone:x.phone,service_enabled:Number(x.service_enabled)!==0}))},200,headers);
   }
   if(path==="/api/therapists"&&req.method==="GET"){
    const rows=await env.DB.prepare("SELECT id,username,display_name,phone FROM pm_users WHERE role='therapist' AND active=1 ORDER BY display_name").all();
    return json({therapists:rows.results},200,headers);
   }
   if(path==="/api/patients"&&req.method==="GET"){
    const q=String(url.searchParams.get("q")||"").slice(0,80);
    let stmt,rows;
    if(user.role==="admin"){
     stmt=q?env.DB.prepare("SELECT p.*,u.display_name therapist_name FROM pm_patients p JOIN pm_users u ON u.id=p.therapist_id WHERE p.full_name LIKE ? OR p.patient_code LIKE ? ORDER BY p.created_at DESC LIMIT 500").bind("%"+q+"%","%"+q+"%"):env.DB.prepare("SELECT p.*,u.display_name therapist_name FROM pm_patients p JOIN pm_users u ON u.id=p.therapist_id ORDER BY p.created_at DESC LIMIT 500");
    }else{
     stmt=q?env.DB.prepare("SELECT p.*,u.display_name therapist_name FROM pm_patients p JOIN pm_users u ON u.id=p.therapist_id WHERE p.therapist_id=? AND (p.full_name LIKE ? OR p.patient_code LIKE ?) ORDER BY p.created_at DESC LIMIT 500").bind(user.id,"%"+q+"%","%"+q+"%"):env.DB.prepare("SELECT p.*,u.display_name therapist_name FROM pm_patients p JOIN pm_users u ON u.id=p.therapist_id WHERE p.therapist_id=? ORDER BY p.created_at DESC LIMIT 500").bind(user.id);
    }
    rows=await stmt.all();return json({patients:rows.results},200,headers);
   }
   if(path==="/api/patients"&&req.method==="POST"){
    const d=await body(req);
    if(!String(d.full_name||"").trim()||!String(d.service_type||"").trim())return json({error:"Nama pasien dan jenis layanan wajib diisi."},400,headers);
    const therapistId=user.role==="admin"?String(d.therapist_id||""):user.id;
    const therapist=await env.DB.prepare("SELECT id FROM pm_users WHERE id=? AND role='therapist' AND active=1").bind(therapistId).first();
    if(!therapist)return json({error:"Terapis tujuan tidak valid."},400,headers);
    const patientId=id("patient"),code="PM-"+Date.now().toString(36).toUpperCase();
    const fields=[patientId,code,String(d.full_name).trim().slice(0,120),String(d.phone||"").slice(0,30),String(d.address||"").slice(0,500),d.birth_year?Number(d.birth_year):null,String(d.gender||"").slice(0,30),String(d.service_type).slice(0,100),String(d.complaint_notes||"").slice(0,2000),String(d.allergy_notes||"").slice(0,1000),String(d.medical_notes||"").slice(0,2000),therapistId,d.visit_date||null,d.next_visit_date||null,user.id];
    await env.DB.prepare("INSERT INTO pm_patients(id,patient_code,full_name,phone,address,birth_year,gender,service_type,complaint_notes,allergy_notes,medical_notes,therapist_id,visit_date,next_visit_date,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(...fields).run();
    await env.DB.prepare("INSERT INTO pm_audit_log(actor_user_id,action,patient_id) VALUES(?,?,?)").bind(user.id,"patient.create",patientId).run();
    return json({ok:true,patient_id:patientId,patient_code:code},201,headers);
   }
   const m=path.match(/^\/api\/patients\/([^/]+)$/);
   if(m&&req.method==="PATCH"){
    const patient=await env.DB.prepare("SELECT * FROM pm_patients WHERE id=?").bind(m[1]).first();
    if(!patient)return json({error:"Pasien tidak ditemukan."},404,headers);
    if(user.role!=="admin"&&patient.therapist_id!==user.id)return json({error:"Tidak berhak mengakses pasien ini."},403,headers);
    const d=await body(req),therapistId=user.role==="admin"?String(d.therapist_id||patient.therapist_id):user.id;
    const allowed=["full_name","phone","address","birth_year","gender","service_type","complaint_notes","allergy_notes","medical_notes","visit_date","next_visit_date","status"];
    const v=k=>d[k]===undefined?patient[k]:d[k];
    await env.DB.prepare("UPDATE pm_patients SET full_name=?,phone=?,address=?,birth_year=?,gender=?,service_type=?,complaint_notes=?,allergy_notes=?,medical_notes=?,therapist_id=?,visit_date=?,next_visit_date=?,status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(String(v("full_name")).slice(0,120),String(v("phone")||"").slice(0,30),String(v("address")||"").slice(0,500),v("birth_year")||null,String(v("gender")||"").slice(0,30),String(v("service_type")).slice(0,100),String(v("complaint_notes")||"").slice(0,2000),String(v("allergy_notes")||"").slice(0,1000),String(v("medical_notes")||"").slice(0,2000),therapistId,v("visit_date")||null,v("next_visit_date")||null,["active","completed","cancelled"].includes(v("status"))?v("status"):"active",m[1]).run();
    await env.DB.prepare("INSERT INTO pm_audit_log(actor_user_id,action,patient_id) VALUES(?,?,?)").bind(user.id,"patient.update",m[1]).run();
    return json({ok:true},200,headers);
   }
   if(path==="/api/admin/therapists/status"&&req.method==="GET"){
    if(user.role!=="admin")return json({error:"Khusus admin."},403,headers);
    const rows=await env.DB.prepare("SELECT id,username,display_name,phone,service_enabled FROM pm_users WHERE role='therapist' ORDER BY display_name").all();
    return json({therapists:(rows.results||[]).map(x=>({...x,service_enabled:Number(x.service_enabled)!==0}))},200,headers);
   }
   const serviceMatch=path.match(/^\\/api\\/admin\\/therapists\\/([^/]+)\\/service$/);
   if(serviceMatch&&req.method==="PATCH"){
    if(user.role!=="admin")return json({error:"Khusus admin."},403,headers);
    const d=await body(req);
    if(typeof d.service_enabled!=="boolean")return json({error:"service_enabled harus true atau false."},400,headers);
    const target=await env.DB.prepare("SELECT id,role FROM pm_users WHERE id=?").bind(serviceMatch[1]).first();
    if(!target||target.role!=="therapist")return json({error:"Terapis tidak ditemukan."},404,headers);
    await env.DB.prepare("UPDATE pm_users SET service_enabled=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(d.service_enabled?1:0,target.id).run();
    await env.DB.prepare("INSERT INTO pm_audit_log(actor_user_id,action,detail) VALUES(?,?,?)").bind(user.id,d.service_enabled?"therapist.service_enabled":"therapist.service_disabled",target.id).run();
    return json({ok:true,service_enabled:d.service_enabled},200,headers);
   }
   if(path==="/api/admin/users"&&req.method==="GET"){
    if(user.role!=="admin")return json({error:"Khusus admin."},403,headers);
    const rows=await env.DB.prepare("SELECT id,username,display_name,role,phone,active,must_change_password,service_enabled FROM pm_users ORDER BY role,display_name").all();
    return json({users:rows.results},200,headers);
   }
   if(path==="/api/admin/users/password"&&req.method==="POST"){
    if(user.role!=="admin")return json({error:"Khusus admin."},403,headers);
    const d=await body(req),target=String(d.user_id||""),pw=String(d.new_password||"");
    if(pw.length<12)return json({error:"Password minimal 12 karakter."},400,headers);
    const exists=await env.DB.prepare("SELECT id FROM pm_users WHERE id=?").bind(target).first();if(!exists)return json({error:"Akun tidak ditemukan."},404,headers);
    await env.DB.prepare("UPDATE pm_users SET password_hash=?,must_change_password=1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(await passwordHash(pw),target).run();
    await env.DB.prepare("DELETE FROM pm_sessions WHERE user_id=?").bind(target).run();
    return json({ok:true},200,headers);
   }
   return json({error:"Endpoint tidak ditemukan."},404,headers);
  }catch(e){
   return json({error:"Terjadi kesalahan server.",detail:String(e?.message||e||"Unknown error"),error_name:String(e?.name||"Error")},500,headers);
  }
 }
};
