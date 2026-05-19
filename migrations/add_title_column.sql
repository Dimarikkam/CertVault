-- Migration: add title and organization columns to certificates
-- Run: psql -U certvault_user -d certvault_db -f migrations/add_title_column.sql

ALTER TABLE certificates ADD COLUMN IF NOT EXISTS title VARCHAR(255);
ALTER TABLE certificates ADD COLUMN IF NOT EXISTS organization VARCHAR(255);
ALTER TABLE certificates ADD COLUMN IF NOT EXISTS serial_number VARCHAR(128);
