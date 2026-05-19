-- Migration: Remove unused columns from certificates table
-- Run: PGPASSWORD=... psql -h 127.0.0.1 -U certvault_user -d certvault_db -f scripts/drop-unused-certificate-columns.sql

ALTER TABLE certificates DROP COLUMN IF EXISTS encrypted_private_key;
ALTER TABLE certificates DROP COLUMN IF EXISTS private_key_iv;
ALTER TABLE certificates DROP COLUMN IF EXISTS private_key_salt;
ALTER TABLE certificates DROP COLUMN IF EXISTS encryption_iterations;
