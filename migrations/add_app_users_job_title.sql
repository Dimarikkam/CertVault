-- Должность пользователя (для лицевого счёта и форм)
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS job_title VARCHAR(500);
