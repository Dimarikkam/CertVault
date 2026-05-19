-- Migration: add app_skzi_devices table for separate SKZI device storage
-- Run: psql -U certvault_user -d certvault_db -f migrations/add_skzi_devices.sql

CREATE TABLE IF NOT EXISTS app_skzi_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT ALL PRIVILEGES ON TABLE app_skzi_devices TO certvault_user;

