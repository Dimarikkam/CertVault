import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { generateUUID } from '@/lib/server-utils';
import { ensureAppUsersJobTitleColumn } from '@/lib/ensure-app-users-schema';
export async function GET() {
  try {
    await ensureAppUsersJobTitleColumn();
    const { rows } = await pool.query(
      `SELECT
         r.id,
         r.account_number as "accountNumber",
         r.serial_number as "serialNumber",
         r.inventory_number as "inventoryNumber",
         r.created_at as "createdAt",
         r.user_id as "userId",
         r.device_id as "deviceId",
         u.first_name as "userFirstName",
         u.last_name as "userLastName",
         u.patronymic as "userPatronymic",
         u.job_title as "userJobTitle",
         d.device_name as "deviceName"
       FROM app_registrations r
       JOIN app_users u ON u.id = r.user_id
       JOIN app_skzi_devices d ON d.id = r.device_id
       ORDER BY r.created_at DESC`
    );
    const list = rows.map((row: Record<string, unknown>) => ({
      id: row.id,
      accountNumber: row.accountNumber,
      serialNumber: row.serialNumber,
      inventoryNumber: row.inventoryNumber,
      createdAt: row.createdAt,
      userId: row.userId,
      deviceId: row.deviceId,
      userName: [row.userLastName, row.userFirstName, row.userPatronymic].filter(Boolean).join(' '),
      userJobTitle: row.userJobTitle != null && String(row.userJobTitle).trim() !== '' ? String(row.userJobTitle).trim() : null,
      deviceName: row.deviceName,
    }));
    return NextResponse.json(list);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isMissing = typeof message === 'string' && message.includes('app_registrations');
    if (isMissing) return NextResponse.json([], { headers: { 'X-Database-Status': 'missing' } });
    console.error('API_ERROR: Failed to fetch registrations.', { message });
    return NextResponse.json(
      { message: 'Не удалось загрузить журнал: ' + message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { userId, deviceId, serialNumber, inventoryNumber } = body;
    if (!userId || typeof userId !== 'string' || !deviceId || typeof deviceId !== 'string') {
      return NextResponse.json(
        { message: 'Выберите пользователя и устройство СКЗИ.' },
        { status: 400 }
      );
    }
    if (!serialNumber || typeof serialNumber !== 'string') {
      return NextResponse.json(
        { message: 'Укажите серийный номер.' },
        { status: 400 }
      );
    }
    const invNumber = inventoryNumber != null ? String(inventoryNumber).trim() : '';

    const id = await generateUUID();
    let accountNumber: string;
    const { rows: existing } = await pool.query<{ account_number: string }>(
      `SELECT account_number FROM app_registrations WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (existing.length > 0) {
      accountNumber = existing[0].account_number;
    } else {
      const { rows: seqRows } = await pool.query(`SELECT nextval('reg_account_seq') as n`);
      const num = String(seqRows[0].n).padStart(8, '0');
      accountNumber = `LS-${num}`;
    }

    await pool.query(
      `INSERT INTO app_registrations (id, user_id, device_id, serial_number, inventory_number, account_number)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, userId, deviceId, serialNumber.trim(), invNumber, accountNumber]
    );

    const { rows } = await pool.query(
      `SELECT id, user_id as "userId", device_id as "deviceId", serial_number as "serialNumber",
              inventory_number as "inventoryNumber", account_number as "accountNumber", created_at as "createdAt"
       FROM app_registrations WHERE id = $1`,
      [id]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to create registration.', { message });
    return NextResponse.json(
      { message: 'Не удалось зарегистрировать: ' + message },
      { status: 500 }
    );
  }
}
