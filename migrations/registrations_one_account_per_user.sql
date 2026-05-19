-- Один лицевой счёт на пользователя: несколько устройств могут иметь один account_number.
-- Run: psql -U certvault_user -d certvault_db -f migrations/registrations_one_account_per_user.sql

-- Удаляем UNIQUE по account_number (имена ограничений в PostgreSQL могут отличаться)
ALTER TABLE app_registrations DROP CONSTRAINT IF EXISTS app_registrations_account_number_key;
ALTER TABLE app_registrations DROP CONSTRAINT IF EXISTS app_registrations_account;

-- Удалить любой другой UNIQUE на этой таблице (если имя отличалось)
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT c.conname FROM pg_constraint c
           JOIN pg_class t ON c.conrelid = t.oid
           WHERE t.relname = 'app_registrations' AND c.contype = 'u'
  LOOP
    EXECUTE format('ALTER TABLE app_registrations DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;
