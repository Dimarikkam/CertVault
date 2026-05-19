# CertVault

Веб-приложение для **учёта сертификатов электронной подписи**, **операций с ними** и **регистрации средств криптографической защиты информации (СКЗИ)** на пользователей организации. Поддерживает журналы учёта, отчёты и формирование Word-документов по внутренним бланкам.

---

## Назначение

CertVault объединяет в одном интерфейсе:

- реестр сертификатов с контролем сроков действия;
- аудит операций (добавление, замена, удаление);
- справочники пользователей и устройств СКЗИ;
- регистрацию устройств на лицевые счёта;
- журналы учёта (лицевые счета, носители, сводный журнал по всем регистрациям СКЗИ);
- выгрузку отчётов (CSV, Word).

---

## Функциональность

### Учёт сертификатов

| Раздел | Возможности |
|--------|-------------|
| **Сертификаты** | Просмотр списка, фильтрация по статусу (действующие, скоро истекают, истекли), карточка сертификата, разбор полей X.509 (PKI.js) |
| **Добавить сертификат** | Загрузка и сохранение сертификата, привязка к пользователю, запись в журнал операций |
| **Журнал операций** | Хронология действий с сертификатами (кто, когда, что сделал) |
| **Замена / удаление** | Замена сертификата, удаление с подтверждением, логирование |

Дополнительно: хранение **закрытых ключей** (отдельная таблица) и связь с сертификатом через **HMAC-ссылку** (`CERT_KEY_LINK_SECRET`), без прямого хранения связи в открытом виде.

### Настройки и справочники

| Раздел | Возможности |
|--------|-------------|
| **Пользователи** | CRUD пользователей приложения (ФИО, должность) |
| **Устройства СКЗИ** | CRUD наименований устройств в справочнике |
| **Регистрация** | Выбор пользователя (поиск по ФИО), несколько строк устройств: устройство, серийный и инвентарный номер; один **лицевой счёт** на пользователя (`LS-XXXXXXXX`) |
| **Отчётность** | CSV: истекающие сертификаты (90 дней), журнал аудита операций; Word: журнал учёта носителей |

### Журналы учёта

| Раздел | Источник данных | Возможности |
|--------|-----------------|-------------|
| **Лицевой счёт** | `app_registrations` | Список пользователей с лицевым счётом; просмотр устройств; скачивание **Заключение** и **Лицевой счёт** (.docx) |
| **Журнал учёта носителей** | `app_media_journal` | Таблица записей, добавление/редактирование/удаление |
| **Журнал учета** (СКЗИ) | `app_registrations` (автоматически) | Полный список всех зарегистрированных устройств; **фильтр по устройству**, **поиск по ФИО и серийному номеру**; только просмотр (редактирование — через регистрацию) |

### Документы Word (.docx)

| Документ | Ориентация | Описание |
|----------|------------|----------|
| **Заключение СКЗИ** | Книжная | Бланк заключения по данным пользователя и устройств |
| **Лицевой счёт пользователя СКЗИ** | Альбомная | Таблица из 8 столбцов по образцу; ответственный исполнитель в шаблоне |

### Аутентификация

- Вход через **LDAP** (Active Directory / домен).
- Режим без LDAP: `LDAP_DISABLED=true` и локальная пара **admin / admin** (только для разработки).
- Сессия пользователя в интерфейсе (отображаемое имя из LDAP).

### API (REST)

| Метод | Путь | Назначение |
|-------|------|------------|
| GET | `/api/health` | Проверка работоспособности |
| POST | `/api/auth/ldap-login` | Вход LDAP |
| GET/POST | `/api/certificates` | Список / добавление сертификатов |
| GET/PATCH/DELETE | `/api/certificates/[id]` | Операции с сертификатом |
| GET/POST | `/api/certificates/[id]/private-keys` | Закрытые ключи |
| GET | `/api/operations` | Журнал операций |
| GET/POST | `/api/app-users` | Пользователи приложения |
| PATCH/DELETE | `/api/app-users/[id]` | Изменение / удаление пользователя |
| GET/POST | `/api/skzi-devices` | Справочник устройств СКЗИ |
| PATCH/DELETE | `/api/skzi-devices/[id]` | Изменение / удаление устройства |
| GET/POST | `/api/registrations` | Регистрации / журнал для лицевых счетов |
| DELETE | `/api/registrations/[id]` | Удаление регистрации |
| GET | `/api/skzi-journal` | Сводный журнал учёта СКЗИ |
| GET/POST/PATCH/DELETE | `/api/media-journal`, `[id]` | Журнал носителей |

---

## Стек технологий

### Frontend

| Технология | Версия / роль |
|------------|----------------|
| [Next.js](https://nextjs.org/) | 13.5 (App Router) |
| [React](https://react.dev/) | 18 |
| [TypeScript](https://www.typescriptlang.org/) | 5 |
| [Tailwind CSS](https://tailwindcss.com/) | 3.4 |
| [Radix UI](https://www.radix-ui.com/) | Примитивы (диалоги, select, sidebar, toast и др.) |
| [shadcn/ui](https://ui.shadcn.com/) | Стилизованные компоненты (`src/components/ui`) |
| [SWR](https://swr.vercel.app/) | Загрузка и кэш API на клиенте |
| [React Hook Form](https://react-hook-form.com/) + [Zod](https://zod.dev/) | Формы и валидация |
| [Lucide React](https://lucide.dev/) | Иконки |
| [date-fns](https://date-fns.org/) | Даты и локаль `ru` |
| [Recharts](https://recharts.org/) | Графики (дашборд) |

### Backend (в рамках Next.js)

| Технология | Роль |
|------------|------|
| Next.js Route Handlers | REST API (`src/app/api/**`) |
| [node-postgres](https://node-postgres.com/) (`pg`) | PostgreSQL |
| [ldapjs](https://ldapjs.org/) | Аутентификация LDAP |
| [PKI.js](https://pkijs.org/) + asn1js | Разбор сертификатов X.509 |
| [docx](https://www.npmjs.com/package/docx) | Генерация Word на клиенте |

### Инфраструктура и инструменты

| Технология | Роль |
|------------|------|
| PostgreSQL | Основное хранилище |
| [PM2](https://pm2.keymetrics.io/) | Продакшен-процесс (`ecosystem.config.cjs`, порт **9002**) |
| [dotenv](https://github.com/motdotla/dotenv) | Переменные окружения (`.env.local`) |

---

## Структура проекта

```
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/                  # REST API
│   │   ├── login/                # Страница входа
│   │   ├── layout.tsx
│   │   └── page.tsx              # Главная (sidebar + dashboard)
│   ├── components/               # UI и разделы приложения
│   │   ├── ui/                   # shadcn/ui
│   │   ├── dashboard.tsx
│   │   ├── registration-form.tsx
│   │   ├── skzi-journal-view.tsx
│   │   ├── registrations-journal-view.tsx
│   │   ├── media-journal-view.tsx
│   │   └── ...
│   ├── lib/                      # БД, docx, утилиты
│   └── hooks/
├── migrations/                   # SQL-миграции (дополнения к init.sql)
├── scripts/                      # Служебные скрипты
├── init.sql                      # Базовая схема БД
├── ecosystem.config.cjs          # PM2
├── .env.example                  # Шаблон переменных окружения
└── package.json
```

---

## Требования

- **Node.js** 18+ (рекомендуется 20 LTS)
- **npm** 8+
- **PostgreSQL** 14+
- (Опционально) **LDAP** / Active Directory для входа
- (Продакшен) **PM2** — уже в `devDependencies`, можно `npx pm2`

---

## Быстрый старт

### 1. Клонирование и зависимости

```bash
git clone <url-репозитория> certvault
cd certvault
npm install
```

### 2. База данных

Создайте БД и пользователя PostgreSQL, затем выполните начальную схему:

```bash
psql -U postgres -c "CREATE USER certvault_user WITH PASSWORD 'your_password';"
psql -U postgres -c "CREATE DATABASE certvault_db OWNER certvault_user;"
psql -U certvault_user -d certvault_db -f init.sql
```

При обновлении существующей БД применяйте файлы из `migrations/` по порядку (см. комментарии в файлах). Для удаления устаревших таблиц ViPNet/КриптоПро: `migrations/drop_vipnet_cryptopro_journals.sql`.

### 3. Переменные окружения

```bash
cp .env.example .env.local
# Отредактируйте .env.local — не коммитьте секреты в Git
```

### 4. Режим разработки

```bash
npm run dev
```

Приложение: **http://localhost:9002** (хост `0.0.0.0`, порт **9002**).

### 5. Продакшен (PM2)

```bash
npm run build
npm run pm2:start
npm run pm2:logs    # логи
npm run pm2:restart # после изменений и нового build
```

---

## Переменные окружения

| Переменная | Обязательно | Описание |
|------------|-------------|----------|
| `POSTGRES_URL` или `DATABASE_URL` | Да | Строка подключения PostgreSQL |
| `CERT_KEY_LINK_SECRET` | Да* | Секрет для HMAC-связи сертификат ↔ закрытый ключ |
| `LDAP_URL` | Для LDAP | URL сервера LDAP, напр. `ldap://dc.example.com:389` |
| `LDAP_BASE_DN` | Для LDAP | Base DN, напр. `DC=example,DC=com` |
| `LDAP_DOMAIN` | Нет | Домен для логина `user@domain` |
| `LDAP_BIND_DN` | Нет | Учётная запись для поиска пользователей |
| `LDAP_BIND_PASSWORD` | Нет | Пароль bind-учётки |
| `LDAP_USER_FILTER` | Нет | Фильтр поиска, по умолчанию `(userPrincipalName={username})` |
| `LDAP_USERNAME_ATTRIBUTE` | Нет | Атрибут логина, по умолчанию `userPrincipalName` |
| `LDAP_DISABLED` | Нет | `true` — LDAP выкл., вход `admin`/`admin` |

\* Без секрета связь ключей с сертификатами работать не будет.

Полный шаблон: [.env.example](.env.example).

---

## Скрипты npm

| Команда | Описание |
|---------|----------|
| `npm run dev` | Dev-сервер Next.js, порт 9002 |
| `npm run build` | Production-сборка |
| `npm start` | `next start` (без PM2) |
| `npm run lint` | ESLint (Next.js) |
| `npm run typecheck` | Проверка TypeScript |
| `npm run pm2:start` | Запуск через PM2 |
| `npm run pm2:stop` | Остановка PM2 |
| `npm run pm2:restart` | Перезапуск PM2 |
| `npm run pm2:logs` | Логи PM2 |
| `npm run migrate:obfuscate-links` | Миграция HMAC-ссылок ключей |

---

## Публикация на GitHub

Подробная инструкция:

- **SSH и токен (HTTPS):** [docs/GITHUB_SSH.md](docs/GITHUB_SSH.md)
- **Кратко:** [docs/GITHUB.md](docs/GITHUB.md)
- **Скрипт:** `chmod +x scripts/github-push-ssh.sh && ./scripts/github-push-ssh.sh ВАШ_ЛОГИН certvault`

**Важно перед push:**

- Не коммитьте `.env`, `.env.local` и файлы с паролями.
- Проверьте, что в истории Git нет секретов (при утечке — смените пароли БД и LDAP).
- В репозитории остаётся только `.env.example` с плейсхолдерами.

---

## Безопасность

- Храните секреты только в `.env.local` или секретах CI/CD.
- Ограничьте доступ к PostgreSQL по сети.
- В продакшене отключите `LDAP_DISABLED` и пароль `admin/admin`.
- Регулярно обновляйте зависимости (`npm audit`).

---

## Лицензия

Проект помечен как `private` в `package.json`. Уточните лицензию у правообладателя перед публикацией в открытый репозиторий.
