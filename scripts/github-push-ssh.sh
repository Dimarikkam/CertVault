#!/usr/bin/env bash
# Первый push CertVault на GitHub по SSH.
# Использование: ./scripts/github-push-ssh.sh GITHUB_USER REPO_NAME
# Пример:       ./scripts/github-push-ssh.sh myorg certvault

set -euo pipefail

GITHUB_USER="${1:-Dimarikkam}"
REPO_NAME="${2:-CertVault}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [[ -z "$GITHUB_USER" ]]; then
  echo "Использование: $0 GITHUB_USER [REPO_NAME]"
  echo "Пример:        $0 myusername certvault"
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  echo "Ошибка: git не установлен. Выполните: sudo dnf install -y git"
  exit 1
fi

REMOTE="git@github.com:${GITHUB_USER}/${REPO_NAME}.git"

cd "$ROOT"

echo "==> Проверка SSH к GitHub..."
if ! ssh -o BatchMode=yes -o ConnectTimeout=10 -T git@github.com 2>&1 | grep -qiE 'successfully authenticated|Hi '; then
  echo "SSH к GitHub не настроен. См. docs/GITHUB_SSH.md (раздел 1)."
  exit 1
fi

echo "==> Проверка секретов..."
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  if git ls-files --error-unmatch .env.local 2>/dev/null; then
    echo "Ошибка: .env.local уже в индексе Git. Удалите из индекса:"
    echo "  git rm --cached .env.local"
    exit 1
  fi
fi

if [[ -f .env.local ]]; then
  echo "Напоминание: .env.local не должен попасть в коммит (должен быть в .gitignore)."
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "==> git init"
  git init
  git branch -M main
fi

if git remote get-url origin >/dev/null 2>&1; then
  CURRENT="$(git remote get-url origin)"
  if [[ "$CURRENT" != "$REMOTE" ]]; then
    echo "origin уже задан: $CURRENT"
    read -r -p "Заменить на $REMOTE? [y/N] " ans
    if [[ "${ans,,}" == "y" ]]; then
      git remote set-url origin "$REMOTE"
    fi
  fi
else
  git remote add origin "$REMOTE"
fi

echo "==> git add / commit"
git add .
if git diff --cached --quiet; then
  echo "Нет изменений для коммита."
else
  git commit -m "Initial commit: CertVault — учёт сертификатов и СКЗИ" || true
fi

echo "==> git push -u origin main"
git push -u origin main

echo "Готово: https://github.com/${GITHUB_USER}/${REPO_NAME}"
