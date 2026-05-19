-- Миграция: если в operations есть user_name, переименовать в "user" (для совместимости с init.sql)
-- Выполнить: psql -U certvault_user -d certvault_db -f scripts/migrate-operations-user-column.sql
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'operations' AND column_name = 'user_name'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'operations' AND column_name = 'user'
  ) THEN
    ALTER TABLE operations RENAME COLUMN user_name TO "user";
    RAISE NOTICE 'Column user_name renamed to "user"';
  END IF;
END $$;
