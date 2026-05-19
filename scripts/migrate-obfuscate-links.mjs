#!/usr/bin/env node
/**
 * Миграция: перенос связей ключ↔сертификат в закодированный вид (link_hash).
 * Запуск: node scripts/migrate-obfuscate-links.mjs
 * Требует: CERT_KEY_LINK_SECRET в .env.local
 */
import pg from 'pg';
import { createHmac } from 'crypto';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

function loadEnv() {
  const path = resolve(root, '.env.local');
  if (!existsSync(path)) return;
  const content = readFileSync(path, 'utf8');
  for (const line of content.split('\n')) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '');
  }
}

function computeLinkHash(certificateId, secret) {
  return createHmac('sha256', secret).update(certificateId).digest('hex');
}

async function main() {
  loadEnv();
  const secret = process.env.CERT_KEY_LINK_SECRET || process.env.POSTGRES_URL?.slice(0, 32);
  if (!secret || secret.length < 16) {
    console.error('Ошибка: задайте CERT_KEY_LINK_SECRET в .env.local (мин. 16 символов)');
    process.exit(1);
  }

  const connString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connString) {
    console.error('Ошибка: задайте DATABASE_URL или POSTGRES_URL');
    process.exit(1);
  }

  const pool = new pg.Pool({ connectionString: connString });

  try {
    const hasCol = await pool.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'private_keys' AND column_name = 'certificate_id'
    `);
    if (hasCol.rows.length === 0) {
      console.log('Колонка certificate_id уже удалена. Миграция не требуется.');
      return;
    }

    const rows = await pool.query('SELECT id, certificate_id FROM private_keys');
    if (rows.rows.length === 0) {
      console.log('Нет записей для миграции.');
    } else {
      for (const r of rows.rows) {
        const linkHash = computeLinkHash(r.certificate_id, secret);
        await pool.query(
          'INSERT INTO cert_key_links (link_hash, key_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [linkHash, r.id]
        );
      }
      console.log(`Перенесено ${rows.rows.length} связей в cert_key_links.`);
    }

    await pool.query('ALTER TABLE private_keys DROP COLUMN IF EXISTS certificate_id');
    await pool.query('DROP INDEX IF EXISTS idx_private_keys_certificate_id');
    console.log('Колонка certificate_id удалена.');
  } catch (e) {
    console.error(e);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
