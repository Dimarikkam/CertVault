-- Регистрации: пользователь + устройство СКЗИ + серийный/инвентарный номер, лицевой счет
-- Run: psql -U certvault_user -d certvault_db -f migrations/add_registrations.sql

CREATE SEQUENCE IF NOT EXISTS reg_account_seq;

CREATE TABLE IF NOT EXISTS app_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    device_id UUID NOT NULL REFERENCES app_skzi_devices(id) ON DELETE CASCADE,
    serial_number VARCHAR(255) NOT NULL,
    inventory_number VARCHAR(255) NOT NULL,
    account_number VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_registrations_user_id ON app_registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_app_registrations_account_number ON app_registrations(account_number);

GRANT ALL PRIVILEGES ON TABLE app_registrations TO certvault_user;
GRANT USAGE, SELECT ON SEQUENCE reg_account_seq TO certvault_user;
