-- Migration: Add encryption_iterations column for configurable PBKDF2 iterations
-- Run: psql -U certvault_user -d certvault_db -f scripts/add-encryption-iterations.sql

ALTER TABLE certificates
ADD COLUMN IF NOT EXISTS encryption_iterations INTEGER DEFAULT 100000;

COMMENT ON COLUMN certificates.encryption_iterations IS 'PBKDF2 iterations used for private key encryption (default 100000)';
