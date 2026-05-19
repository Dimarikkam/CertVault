-- Migration: add app_users table for "Добавить пользователя"
-- Run: psql -U certvault_user -d certvault_db -f migrations/add_app_users.sql

CREATE TABLE IF NOT EXISTS app_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    patronymic VARCHAR(255),
    skzi_device VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE app_users ADD COLUMN IF NOT EXISTS skzi_device VARCHAR(255);

GRANT ALL PRIVILEGES ON TABLE app_users TO certvault_user;
