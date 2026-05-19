-- Migration: Скрыть связь ключей с сертификатами (кодирование через хеш)
-- В БД хранится только link_hash — без CERT_KEY_LINK_SECRET невозможно определить связь.
-- 1. Run: psql ... -f scripts/obfuscate-cert-key-links.sql
-- 2. Run: node scripts/migrate-obfuscate-links.mjs (переносит данные и удаляет certificate_id)

CREATE TABLE IF NOT EXISTS cert_key_links (
    link_hash VARCHAR(64) NOT NULL,
    key_id UUID NOT NULL REFERENCES private_keys(id) ON DELETE CASCADE,
    PRIMARY KEY (link_hash, key_id)
);
CREATE INDEX IF NOT EXISTS idx_cert_key_links_link_hash ON cert_key_links(link_hash);
CREATE INDEX IF NOT EXISTS idx_cert_key_links_key_id ON cert_key_links(key_id);
GRANT ALL PRIVILEGES ON TABLE cert_key_links TO certvault_user;
