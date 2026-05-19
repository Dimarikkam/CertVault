# Настройка базы данных CertVault

## Проверка подключения

1. **Проверить доступность API:**
   ```
   curl http://localhost:9002/api/health
   ```
   - `{"status":"ok","database":"connected"}` — БД подключена
   - `{"status":"error","database":"disconnected"}` — БД недоступна

2. **Проверить PostgreSQL напрямую:**
   ```bash
   psql "postgresql://certvault_user:Rhenjq@10.0.7.220:5432/certvault_db?sslmode=disable" -c "SELECT 1"
   ```

3. **Проверить сеть:**
   ```bash
   nc -zv 10.0.7.220 5432
   ping 10.0.7.220
   ```

## Настройка .env.local

Файл `.env.local` в корне проекта:
```
POSTGRES_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=disable"
```

## Локальный PostgreSQL

Если PostgreSQL установлен локально:
```
POSTGRES_URL="postgresql://postgres:password@127.0.0.1:5432/certvault_db"
```

Создание БД и таблиц:
```bash
createdb certvault_db
psql -d certvault_db -f src/lib/schema.sql
```
