import pool from '@/lib/db';

let ensurePromise: Promise<void> | null = null;

/**
 * Добавляет столбец job_title в app_users, если его ещё нет.
 * Нужны права ALTER TABLE на app_users (обычно есть у владельца приложения).
 */
export function ensureAppUsersJobTitleColumn(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        await pool.query(
          `ALTER TABLE app_users ADD COLUMN IF NOT EXISTS job_title VARCHAR(500);`
        );
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn('[ensureAppUsersJobTitleColumn] не удалось добавить столбец:', msg);
      }
    })();
  }
  return ensurePromise;
}
