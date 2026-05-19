-- Добавить столбцы: Инвентарный №, Должность/Отдел, Кабинет.
-- Run: psql -U certvault_user -d certvault_db -f migrations/add_media_journal_columns.sql

ALTER TABLE app_media_journal ADD COLUMN IF NOT EXISTS inventory_number VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE app_media_journal ADD COLUMN IF NOT EXISTS position_department VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE app_media_journal ADD COLUMN IF NOT EXISTS room VARCHAR(255) NOT NULL DEFAULT '';
