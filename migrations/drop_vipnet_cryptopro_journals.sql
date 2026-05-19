-- Удаление журналов ViPNet и КриптоПро (приложение больше их не использует).
-- Выполните на существующей БД при необходимости:
--   psql -U certvault_user -d certvault_db -f migrations/drop_vipnet_cryptopro_journals.sql

DROP TABLE IF EXISTS app_vipnet_journal;
DROP TABLE IF EXISTS app_cryptopro_journal;
