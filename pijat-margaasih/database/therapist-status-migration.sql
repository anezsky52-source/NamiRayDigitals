-- Jalankan SATU KALI pada D1 yang terikat ke Worker Pijat Margaasih.
-- Status layanan terpisah dari active (akses login) agar akun dan data tetap aman.
ALTER TABLE pm_users ADD COLUMN service_enabled INTEGER NOT NULL DEFAULT 1 CHECK (service_enabled IN (0,1));
