-- Pijat Margaasih: migration for secure multi-therapist login
-- Existing users, patients, and sessions tables are retained.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS patient_visits (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  therapist_user_id TEXT NOT NULL,
  visit_date TEXT NOT NULL,
  service_type TEXT,
  complaint TEXT,
  anamnesis TEXT,
  examination TEXT,
  action_taken TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (therapist_user_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_visits_therapist_date
  ON patient_visits(therapist_user_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_visits_patient_date
  ON patient_visits(patient_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_audit_created
  ON audit_logs(created_at DESC);
