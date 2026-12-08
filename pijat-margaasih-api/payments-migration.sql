-- Pijat Margaasih payment transaction records
-- Run once on the existing pijat-margaasih-db D1 database.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY,
  payment_code TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('Pembayaran Admin','Komitmen','ZIS')),
  payer_name TEXT NOT NULL,
  payer_phone TEXT,
  amount INTEGER NOT NULL CHECK (amount >= 1000),
  transfer_date TEXT,
  reference_code TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  admin_note TEXT,
  reviewed_by_user_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_payment_status_created
  ON payment_transactions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_category_created
  ON payment_transactions(category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_code
  ON payment_transactions(payment_code);
