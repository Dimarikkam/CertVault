import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { generateUUID } from '@/lib/server-utils';

export async function GET() {
  try {
    const { rows } = await pool.query(
      `SELECT id, arm, serial_number as "serialNumber", model_capacity as "modelCapacity",
              user_name as "userName", seal_number as "sealNumber",
              record_date as "recordDate",
              inventory_number as "inventoryNumber",
              position_department as "positionDepartment",
              room,
              created_at as "createdAt"
       FROM app_media_journal
       ORDER BY record_date DESC, created_at DESC`
    );
    return NextResponse.json(rows);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isMissing = typeof message === 'string' && message.includes('app_media_journal');
    if (isMissing) return NextResponse.json([], { headers: { 'X-Database-Status': 'missing' } });
    console.error('API_ERROR: Failed to fetch media journal.', { message });
    return NextResponse.json(
      { message: 'Не удалось загрузить журнал учета носителей: ' + message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      arm = '',
      serialNumber = '',
      modelCapacity = '',
      userName = '',
      sealNumber = '',
      recordDate,
      inventoryNumber = '',
      positionDepartment = '',
      room = '',
    } = body;

    const date = recordDate
      ? (typeof recordDate === 'string' ? recordDate : String(recordDate)).slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    const id = await generateUUID();
    await pool.query(
      `INSERT INTO app_media_journal (id, arm, serial_number, model_capacity, user_name, seal_number, record_date, inventory_number, position_department, room)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        id,
        String(arm).trim(),
        String(serialNumber).trim(),
        String(modelCapacity).trim(),
        String(userName).trim(),
        String(sealNumber).trim(),
        date,
        String(inventoryNumber).trim(),
        String(positionDepartment).trim(),
        String(room).trim(),
      ]
    );

    const { rows } = await pool.query(
      `SELECT id, arm, serial_number as "serialNumber", model_capacity as "modelCapacity",
              user_name as "userName", seal_number as "sealNumber",
              record_date as "recordDate",
              inventory_number as "inventoryNumber",
              position_department as "positionDepartment",
              room,
              created_at as "createdAt"
       FROM app_media_journal WHERE id = $1`,
      [id]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to create media journal entry.', { message });
    return NextResponse.json(
      { message: 'Не удалось добавить запись: ' + message },
      { status: 500 }
    );
  }
}
