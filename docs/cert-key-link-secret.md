# Секрет для связи ключ↔сертификат

Связь между закрытыми ключами и сертификатами в БД хранится в закодированном виде.

## Как это устроено

- В `private_keys` **нет** прямого указания на сертификат.
- Таблица `cert_key_links` хранит пары `(link_hash, key_id)`.
- `link_hash = HMAC-SHA256(CERT_KEY_LINK_SECRET, certificate_id)` — без секрета нельзя определить, какие ключи к какому сертификату относятся.

## Настройка

1. Добавьте в `.env.local`:
   ```
   CERT_KEY_LINK_SECRET=ваш_секретный_ключ_не_менее_16_символов
   ```

2. Используйте надёжный случайный секрет (например: `openssl rand -hex 32`).

## Миграция существующей БД

Если у вас уже есть `private_keys` с колонкой `certificate_id`:

1. Добавьте `CERT_KEY_LINK_SECRET` в `.env.local`.
2. Выполните SQL: `psql ... -f scripts/obfuscate-cert-key-links.sql`
3. Выполните миграцию данных: `node scripts/migrate-obfuscate-links.mjs`
