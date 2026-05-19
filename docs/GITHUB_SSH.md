# Перенос CertVault на GitHub: SSH (и токен через HTTPS)

На GitHub для `git push` обычно используют **SSH-ключ**. **Personal Access Token (PAT)** применяют с адресом **HTTPS**, не с `git@github.com`.

---

## 0. Установите Git (если ещё нет)

```bash
# RHEL / Alma / Rocky / CentOS 9
sudo dnf install -y git

git --version
```

---

## 1. SSH-ключ для GitHub

```bash
# Замените email на свой
ssh-keygen -t ed25519 -C "your_email@example.com" -f ~/.ssh/id_ed25519_github -N ""

# Агент и ключ
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519_github
```

Показать **публичный** ключ (скопировать целиком в GitHub):

```bash
cat ~/.ssh/id_ed25519_github.pub
```

В GitHub: **Settings → SSH and GPG keys → New SSH key** → вставить содержимое `.pub`.

Проверка:

```bash
ssh -T git@github.com
# Ожидается: Hi USERNAME! You've successfully authenticated...
```

### Опционально: всегда использовать этот ключ для GitHub

Файл `~/.ssh/config`:

```
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_github
  IdentitiesOnly yes
```

---

## 2. Создайте пустой репозиторий на GitHub

1. [github.com/new](https://github.com/new)
2. Имя, например: `certvault`
3. **Без** README / .gitignore (они уже есть в проекте)
4. Запомните: `ВАШ_ЛОГИН` и имя репозитория

SSH-URL будет:

```text
git@github.com:ВАШ_ЛОГИН/certvault.git
```

---

## 3. Первый push из каталога проекта

```bash
cd /home/dshevchenko/app

# Проверка: секреты не в индексе
grep -E '^\.env' .gitignore
test -f .env.local && echo "OK: .env.local есть локально" || true

git init
git branch -M main
git add .
git status

# Убедитесь, что НЕТ в списке: .env.local, node_modules/, .next/
git commit -m "Initial commit: CertVault — учёт сертификатов и СКЗИ"

git remote add origin git@github.com:ВАШ_ЛОГИН/certvault.git
git push -u origin main
```

---

## 4. Вариант с токеном (HTTPS, не SSH)

Если нужен именно **токен** (PAT):

1. GitHub → **Settings → Developer settings → Personal access tokens → Tokens (classic)**
2. Права: минимум **repo** (для приватного репозитория)
3. Скопируйте токен (показывается один раз)

```bash
git remote add origin https://github.com/ВАШ_ЛОГИН/certvault.git
# При push: логин = ВАШ_ЛОГИН, пароль = токен (не пароль от GitHub)

git push -u origin main
```

Или один раз в URL (токен попадёт в `~/.git/config` — осторожно):

```bash
git remote add origin https://ВАШ_ЛОГИН:ВАШ_ТОКЕН@github.com/ВАШ_ЛОГИН/certvault.git
```

Безопаснее: [Git Credential Manager](https://github.com/git-ecosystem/git-credential-manager) или `gh auth login`.

---

## 5. Скрипт в проекте

После установки Git и настройки SSH:

```bash
chmod +x scripts/github-push-ssh.sh
./scripts/github-push-ssh.sh ВАШ_ЛОГИН certvault
```

---

## Частые ошибки

| Ошибка | Решение |
|--------|---------|
| `git: command not found` | `sudo dnf install -y git` |
| `Permission denied (publickey)` | Ключ не добавлен в GitHub или неверный `~/.ssh/config` |
| `remote origin already exists` | `git remote remove origin` и добавить снова |
| В push попал `.env.local` | `git rm --cached .env.local`, сменить пароли БД/LDAP, обновить `.gitignore` |

---

## Безопасность

- **Не коммитьте** `.env.local`, пароли, `CERT_KEY_LINK_SECRET`.
- Токен и SSH-ключ **не отправляйте** в чаты и не кладите в репозиторий.
- Если токен или пароль утекли — отзовите токен в GitHub и смените пароли.
