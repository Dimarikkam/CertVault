# Публикация CertVault на GitHub

**Перенос по SSH (рекомендуется) и вариант с токеном:** см. [GITHUB_SSH.md](GITHUB_SSH.md) и скрипт `scripts/github-push-ssh.sh`.

## Подготовка (один раз)

1. Убедитесь, что **нет секретов** в коммите:
   - `.env`, `.env.local` — в `.gitignore`
   - в `.env.example` только плейсхолдеры (`CHANGE_ME`)
2. Установите Git, если ещё не установлен.

## Создание репозитория на GitHub

1. На [github.com](https://github.com) → **New repository**.
2. Имя, например: `certvault`.
3. **Не** добавляйте README/license с сайта GitHub, если уже есть локальный README.
4. Скопируйте URL репозитория (`git@github.com:USER/certvault.git` или HTTPS).

## Первый push с локальной машины

В каталоге проекта:

```bash
cd /path/to/certvault

git init
git branch -M main
git add .
git status   # проверьте: нет .env.local, node_modules, .next

git commit -m "Initial commit: CertVault — учёт сертификатов и СКЗИ"
git remote add origin git@github.com:USER/certvault.git
git push -u origin main
```

Если используете HTTPS:

```bash
git remote add origin https://github.com/USER/certvault.git
git push -u origin main
```

## Что не должно попасть в репозиторий

| Путь | Причина |
|------|---------|
| `node_modules/` | Зависимости (`npm install`) |
| `.next/` | Сборка Next.js |
| `.env`, `.env.local` | Пароли и секреты |
| `*.log` | Логи |
| `.pm2/` | Локальное состояние PM2 (если появится) |

Всё перечисленное уже в [.gitignore](../.gitignore).

## Обновление репозитория после изменений

```bash
git add .
git commit -m "Краткое описание изменений"
git push
```

## Секреты в GitHub Actions (опционально)

Для CI/CD задайте **Repository secrets**:

- `POSTGRES_URL`
- `CERT_KEY_LINK_SECRET`
- переменные `LDAP_*`

Не храните их в коде и не в коммитах.

## Клонирование на другой сервер

```bash
git clone git@github.com:USER/certvault.git
cd certvault
npm install
cp .env.example .env.local
# настроить .env.local и БД (init.sql + migrations)
npm run build
npm run pm2:start
```

Подробнее о запуске: [README.md](../README.md).
