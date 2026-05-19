-- This script initializes the database for the CertVault application.
-- It creates the necessary tables: 'certificates' and 'operations'.

-- It is recommended to run this script as the application user (e.g., certvault_user)
-- after creating the user and the database.
-- Example command: psql -U certvault_user -d certvault_db -f init.sql

-- Drop tables if they exist to ensure a clean state.
-- Use CASCADE to also remove any dependent objects.
DROP TABLE IF EXISTS cert_key_links CASCADE;
DROP TABLE IF EXISTS private_keys CASCADE;
DROP TABLE IF EXISTS operations CASCADE;
DROP TABLE IF EXISTS certificates CASCADE;

-- Create the 'certificates' table to store certificate information.
CREATE TABLE certificates (
    id UUID PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL, -- In a real multi-user app, this would be a UUID foreign key to a users table.
    certificate_name VARCHAR(255) NOT NULL,
    issuer VARCHAR(255) NOT NULL,
    valid_from TIMESTAMPTZ NOT NULL,
    valid_to TIMESTAMPTZ NOT NULL,
    type VARCHAR(50) NOT NULL,
    certificate_data TEXT NOT NULL,
    title VARCHAR(255), -- Должность (Subject T, OID 2.5.4.12)
    organization VARCHAR(255), -- Управление (Subject O, OID 2.5.4.10)
    serial_number VARCHAR(128) -- Серийный номер для проверки дубликатов
);

-- Create the 'operations' table to log all actions within the application.
CREATE TABLE operations (
    id UUID PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL, -- Corresponds to the user performing the action.
    certificate_id UUID REFERENCES certificates(id) ON DELETE SET NULL, -- Link to the certificate table. When a certificate is deleted, the operation log is preserved with certificate_id=NULL.
    operation VARCHAR(255) NOT NULL,
    "user" VARCHAR(255) NOT NULL, -- User's display name or identifier at the time of operation.
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    details TEXT
);

-- Таблица пользователей приложения (Имя, Фамилия, Отчество).
CREATE TABLE IF NOT EXISTS app_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    patronymic VARCHAR(255),
    job_title VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Таблица устройств СКЗИ.
CREATE TABLE IF NOT EXISTS app_skzi_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Лицевой счёт: последовательность для номера.
CREATE SEQUENCE IF NOT EXISTS reg_account_seq;

-- Регистрации: пользователь, устройство СКЗИ, серийный/инвентарный номер, лицевой счёт.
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

-- Журнал учета носителей.
CREATE TABLE IF NOT EXISTS app_media_journal (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    arm VARCHAR(255) NOT NULL DEFAULT '',
    serial_number VARCHAR(255) NOT NULL DEFAULT '',
    model_capacity VARCHAR(255) NOT NULL DEFAULT '',
    user_name VARCHAR(500) NOT NULL DEFAULT '',
    seal_number VARCHAR(255) NOT NULL DEFAULT '',
    record_date DATE NOT NULL DEFAULT CURRENT_DATE,
    inventory_number VARCHAR(255) NOT NULL DEFAULT '',
    position_department VARCHAR(500) NOT NULL DEFAULT '',
    room VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_app_media_journal_record_date ON app_media_journal(record_date DESC);

-- Журнал учета СКЗИ.
CREATE TABLE IF NOT EXISTS app_skzi_journal (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(500) NOT NULL DEFAULT '',
    serial_numbers VARCHAR(500) NOT NULL DEFAULT '',
    user_name VARCHAR(500) NOT NULL DEFAULT '',
    record_date DATE NOT NULL DEFAULT CURRENT_DATE,
    receipt TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_app_skzi_journal_record_date ON app_skzi_journal(record_date DESC);

-- Add indexes for better query performance.
-- Index on 'valid_to' is crucial for quickly finding expiring certificates.
CREATE INDEX idx_certificates_valid_to ON certificates(valid_to);
-- Index on 'user_id' in both tables for filtering by user.
CREATE INDEX idx_certificates_user_id ON certificates(user_id);
CREATE INDEX idx_operations_user_id ON operations(user_id);
-- Index on 'timestamp' for sorting operations chronologically.
CREATE INDEX idx_operations_timestamp ON operations(timestamp DESC);

-- Grant all privileges on the new tables to the application user.
-- This ensures the application can read and write data.
-- Note: In a production environment with more roles, you might grant more specific privileges (SELECT, INSERT, UPDATE, DELETE).
-- Таблица закрытых ключей (без прямой связи с сертификатами).
-- Связь хранится в cert_key_links через link_hash = HMAC(secret, cert_id).
CREATE TABLE IF NOT EXISTS private_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_name VARCHAR(255) NOT NULL,
    key_data TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS cert_key_links (
    link_hash VARCHAR(64) NOT NULL,
    key_id UUID NOT NULL REFERENCES private_keys(id) ON DELETE CASCADE,
    PRIMARY KEY (link_hash, key_id)
);
CREATE INDEX IF NOT EXISTS idx_cert_key_links_link_hash ON cert_key_links(link_hash);
GRANT ALL PRIVILEGES ON TABLE private_keys TO certvault_user;
GRANT ALL PRIVILEGES ON TABLE cert_key_links TO certvault_user;

GRANT ALL PRIVILEGES ON TABLE certificates TO certvault_user;
GRANT ALL PRIVILEGES ON TABLE operations TO certvault_user;
GRANT ALL PRIVILEGES ON TABLE app_users TO certvault_user;
GRANT ALL PRIVILEGES ON TABLE app_skzi_devices TO certvault_user;
GRANT ALL PRIVILEGES ON TABLE app_registrations TO certvault_user;
GRANT ALL PRIVILEGES ON TABLE app_media_journal TO certvault_user;
GRANT ALL PRIVILEGES ON TABLE app_skzi_journal TO certvault_user;
GRANT USAGE, SELECT ON SEQUENCE reg_account_seq TO certvault_user;
