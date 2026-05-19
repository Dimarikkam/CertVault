-- Журнал учета СКЗИ: наименование, серийные номера, ФИО пользователя, дата и расписка.
-- Run: psql -U certvault_user -d certvault_db -f migrations/add_skzi_journal.sql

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
GRANT ALL PRIVILEGES ON TABLE app_skzi_journal TO certvault_user;
