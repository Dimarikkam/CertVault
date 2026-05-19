-- Журнал учета носителей: ARM, серийный номер, тип/ёмкость, пользователь, номер пломбы, дата.
-- Run: psql -U certvault_user -d certvault_db -f migrations/add_media_journal.sql

CREATE TABLE IF NOT EXISTS app_media_journal (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    arm VARCHAR(255) NOT NULL DEFAULT '',
    serial_number VARCHAR(255) NOT NULL DEFAULT '',
    model_capacity VARCHAR(255) NOT NULL DEFAULT '',
    user_name VARCHAR(500) NOT NULL DEFAULT '',
    seal_number VARCHAR(255) NOT NULL DEFAULT '',
    record_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_media_journal_record_date ON app_media_journal(record_date DESC);
GRANT ALL PRIVILEGES ON TABLE app_media_journal TO certvault_user;
