import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { ensureAppUsersJobTitleColumn } from '@/lib/ensure-app-users-schema';

/** Журнал строится из регистраций: одна строка = одно устройство СКЗИ у пользователя. */
export async function GET() {
  try {
    await ensureAppUsersJobTitleColumn();
    const { rows } = await pool.query<{
      id: string;
      device_name: string;
      serial_number: string;
      inventory_number: string | null;
      account_number: string;
      created_at: Date;
      last_name: string;
      first_name: string;
      patronymic: string | null;
    }>(
      `SELECT
         r.id,
         d.device_name,
         r.serial_number,
         r.inventory_number,
         r.account_number,
         r.created_at,
         u.last_name,
         u.first_name,
         u.patronymic
       FROM app_registrations r
       JOIN app_users u ON u.id = r.user_id
       JOIN app_skzi_devices d ON d.id = r.device_id
       ORDER BY r.created_at DESC`
    );

    const list = rows.map((row) => {
      const inv = row.inventory_number != null ? String(row.inventory_number).trim() : '';
      const serial = String(row.serial_number || '').trim();
      const serialNumbers =
        inv && serial
          ? `${serial}; инв./крипт. №: ${inv}`
          : serial || (inv ? `инв./крипт. №: ${inv}` : '—');
      const userName = [row.last_name, row.first_name, row.patronymic].filter(Boolean).join(' ');
      const created = row.created_at instanceof Date ? row.created_at : new Date(row.created_at);
      const recordDate = created.toISOString().slice(0, 10);
      return {
        id: row.id,
        name: String(row.device_name || '').trim() || '—',
        serialNumbers,
        userName: userName.trim() || '—',
        accountNumber: String(row.account_number || '').trim() || '—',
        recordDate,
        receipt: '',
        createdAt: created.toISOString(),
      };
    });

    return NextResponse.json(list);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isMissing =
      typeof message === 'string' &&
      (message.includes('app_registrations') || message.includes('app_skzi_devices'));
    if (isMissing) return NextResponse.json([], { headers: { 'X-Database-Status': 'missing' } });
    console.error('API_ERROR: Failed to fetch skzi journal.', { message });
    return NextResponse.json(
      { message: 'Не удалось загрузить журнал учета СКЗИ: ' + message },
      { status: 500 }
    );
  }
}

export async function POST() {
  return NextResponse.json(
    {
      message:
        'Ручное добавление отключено: журнал формируется автоматически из регистраций устройств СКЗИ.',
    },
    { status: 405 }
  );
}
