-- Меняем ON DELETE CASCADE на SET NULL для сохранения записей операций при удалении сертификата
-- Выполнить: psql -U certvault_user -d certvault_db -f scripts/fix-operations-fk.sql

ALTER TABLE operations DROP CONSTRAINT IF EXISTS operations_certificate_id_fkey;
ALTER TABLE operations ADD CONSTRAINT operations_certificate_id_fkey 
  FOREIGN KEY (certificate_id) REFERENCES certificates(id) ON DELETE SET NULL;
