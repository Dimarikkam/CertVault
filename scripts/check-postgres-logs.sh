#!/bin/bash
# Скрипт для поиска ошибки PostgreSQL в логах

echo "=== Поиск логов PostgreSQL ==="
echo ""

PGDATA="${PGDATA:-/var/lib/pgsql/data}"
LOG_DIR="$PGDATA/log"

echo "1. Проверка каталога логов: $LOG_DIR"
if sudo test -d "$LOG_DIR"; then
    echo "   Каталог найден."
    echo ""
    echo "2. Список лог-файлов:"
    sudo ls -lt "$LOG_DIR" | head -10
    echo ""
    echo "3. Последние записи из логов (ищем ошибки):"
    echo "---"
    sudo tail -150 "$LOG_DIR"/postgresql-*.log 2>/dev/null | grep -A2 -B2 -iE "FATAL|ERROR|PANIC|cannot|refused|failed|aborted" || sudo tail -80 "$LOG_DIR"/postgresql-*.log 2>/dev/null
else
    echo "   Каталог не найден. Пробуем альтернативные пути..."
    for path in /var/log/postgresql /var/lib/pgsql/13/data/log /var/lib/pgsql/data; do
        if sudo test -d "$path"; then
            echo "   Найден: $path"
            sudo ls -la "$path" 2>/dev/null | head -5
            sudo tail -80 "$path"/*.log 2>/dev/null
        fi
    done
fi

echo ""
echo "4. Проверка целостности данных (pg_controldata):"
sudo -u postgres /usr/bin/pg_controldata "$PGDATA" 2>&1 | head -20
