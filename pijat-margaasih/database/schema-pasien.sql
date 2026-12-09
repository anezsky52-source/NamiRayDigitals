-- Pijat Margaasih: database pasien + akun akses
-- Jalankan sekali pada Cloudflare D1 yang dipakai Worker Pijat Margaasih.
-- Password TIDAK disimpan di SQL ini; Worker wajib menyimpan hash PBKDF2/SHA-256
-- dan tidak boleh mengirim password_hash ke browser.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS pm_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','therapist')),
  phone TEXT,
  password_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  must_change_password INTEGER NOT NULL DEFAULT 1 CHECK (must_change_password IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS pm_patients (
  id TEXT PRIMARY KEY,
  patient_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  birth_year INTEGER,
  gender TEXT,
  service_type TEXT NOT NULL,
  complaint_notes TEXT,
  allergy_notes TEXT,
  medical_notes TEXT,
  therapist_id TEXT NOT NULL REFERENCES pm_users(id),
  visit_date TEXT,
  next_visit_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','cancelled')),
  created_by TEXT NOT NULL REFERENCES pm_users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_pm_patients_therapist ON pm_patients(therapist_id);
CREATE INDEX IF NOT EXISTS idx_pm_patients_visit_date ON pm_patients(visit_date);
CREATE INDEX IF NOT EXISTS idx_pm_patients_name ON pm_patients(full_name);

CREATE TABLE IF NOT EXISTS pm_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES pm_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_pm_sessions_user ON pm_sessions(user_id);

CREATE TABLE IF NOT EXISTS pm_audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id TEXT REFERENCES pm_users(id),
  action TEXT NOT NULL,
  patient_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Akun awal (hash password harus dibuat oleh endpoint bootstrap Worker,
-- bukan ditulis sebagai password polos di file SQL/repository publik).
-- 1 admin + 8 terapis; username dibuat dari nama.
INSERT OR IGNORE INTO pm_users (id, username, display_name, role, phone, password_hash)
VALUES
 ('admin-rayvan','rayvan','Ray Van Setiawan','admin','082351544154','BOOTSTRAP_REQUIRED'),
 ('terapis-ahmad-sopian','ahmad.sopian','Ahmad Sopian','therapist','087882308715','BOOTSTRAP_REQUIRED'),
 ('terapis-enden-priatna','enden.priatna','Enden Priatna','therapist','081223649421','BOOTSTRAP_REQUIRED'),
 ('terapis-tubagus-karaeng','tubagus.karaeng','Tubagus Karaeng','therapist','082258481128','BOOTSTRAP_REQUIRED'),
 ('terapis-heri-alghifari','heri.alghifari','Heri Alghifari','therapist','085842853687','BOOTSTRAP_REQUIRED'),
 ('terapis-ilham-al-diannosa','ilham.al.diannosa','Ilham Al Diannosa','therapist','085864013957','BOOTSTRAP_REQUIRED'),
 ('terapis-ahmad-syarifatulloh','ahmad.syarifatulloh','Ahmad Syarifatulloh','therapist','083822741716','BOOTSTRAP_REQUIRED'),
 ('terapis-kusnadi','kusnadi','Kusnadi','therapist','089520660402','BOOTSTRAP_REQUIRED'),
 ('terapis-deden-saepudin','deden.saepudin','Deden Saepudin','therapist','088210784223','BOOTSTRAP_REQUIRED');
