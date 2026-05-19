import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { generateUUID } from '@/lib/server-utils';

export async function GET() {
  try {
    const { rows } = await pool.query(
      `SELECT id, device_name as "deviceName", created_at as "createdAt"
       FROM app_skzi_devices
       ORDER BY created_at DESC`
    );
    return NextResponse.json(rows);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isConnectionError =
      typeof message === 'string' &&
      (message.includes('ECONNREFUSED') ||
        message.includes('connect') ||
        message.includes('relation "app_skzi_devices" does not exist'));
    if (isConnectionError) {
      return NextResponse.json([], {
        headers: { 'X-Database-Status': 'disconnected' },
      });
    }
    console.error('API_ERROR: Failed to fetch SKZI devices.', { message });
    return NextResponse.json(
      { message: 'Failed to fetch SKZI devices: ' + message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { deviceName } = body;
    if (!deviceName || typeof deviceName !== 'string') {
      return NextResponse.json(
        { message: 'Наименование устройства СКЗИ обязательно.' },
        { status: 400 }
      );
    }

    const id = await generateUUID();
    await pool.query(
      `INSERT INTO app_skzi_devices (id, device_name)
       VALUES ($1, $2)`,
      [id, deviceName.trim()]
    );

    const { rows } = await pool.query(
      `SELECT id, device_name as "deviceName", created_at as "createdAt"
       FROM app_skzi_devices WHERE id = $1`,
      [id]
    );

    return NextResponse.json(rows[0], { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to add SKZI device.', { message });
    return NextResponse.json(
      { message: 'Не удалось добавить устройство СКЗИ: ' + message },
      { status: 500 }
    );
  }
}

