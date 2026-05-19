-- Migration: Add private_keys table for storing private key files linked to certificates
-- Run: PGPASSWORD=... psql -h 127.0.0.1 -U certvault_user -d certvault_db -f scripts/add-private-keys-table.sql

CREATE TABLE IF NOT EXISTS private_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_id UUID NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    key_data TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_private_keys_certificate_id ON private_keys(certificate_id);

GRANT ALL PRIVILEGES ON TABLE private_keys TO certvault_user;
