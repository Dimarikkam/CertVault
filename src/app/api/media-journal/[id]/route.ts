import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ message: 'ID записи обязателен.' }, { status: 400 });
  }
  try {
    const body = await request.json();
    const {
      arm,
      serialNumber,
      modelCapacity,
      userName,
      sealNumber,
      recordDate,
      inventoryNumber,
      positionDepartment,
      room,
    } = body;

    const updates: string[] = [];
    const values: unknown[] = [];
    let pos = 1;

    if (arm !== undefined) { updates.push(`arm = $${pos++}`); values.push(String(arm).trim()); }
    if (serialNumber !== undefined) { updates.push(`serial_number = $${pos++}`); values.push(String(serialNumber).trim()); }
    if (modelCapacity !== undefined) { updates.push(`model_capacity = $${pos++}`); values.push(String(modelCapacity).trim()); }
    if (userName !== undefined) { updates.push(`user_name = $${pos++}`); values.push(String(userName).trim()); }
    if (sealNumber !== undefined) { updates.push(`seal_number = $${pos++}`); values.push(String(sealNumber).trim()); }
    if (recordDate !== undefined) {
      const date = String(recordDate).slice(0, 10);
      updates.push(`record_date = $${pos++}`);
      values.push(date);
    }
    if (inventoryNumber !== undefined) { updates.push(`inventory_number = $${pos++}`); values.push(String(inventoryNumber).trim()); }
    if (positionDepartment !== undefined) { updates.push(`position_department = $${pos++}`); values.push(String(positionDepartment).trim()); }
    if (room !== undefined) { updates.push(`room = $${pos++}`); values.push(String(room).trim()); }

    if (updates.length === 0) {
      return NextResponse.json({ message: 'Нет полей для обновления.' }, { status: 400 });
    }

    values.push(id);
    const { rowCount } = await pool.query(
      `UPDATE app_media_journal SET ${updates.join(', ')} WHERE id = $${pos}`,
      values
    );
    if (rowCount === 0) {
      return NextResponse.json({ message: 'Запись не найдена.' }, { status: 404 });
    }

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
    return NextResponse.json(rows[0]);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to update media journal entry.', { id, message });
    return NextResponse.json(
      { message: 'Не удалось обновить запись: ' + message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ message: 'ID записи обязателен.' }, { status: 400 });
  }
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM app_media_journal WHERE id = $1',
      [id]
    );
    if (rowCount === 0) {
      return NextResponse.json({ message: 'Запись не найдена.' }, { status: 404 });
    }
    return NextResponse.json({ message: 'Запись удалена.' }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to delete media journal entry.', { id, message });
    return NextResponse.json(
      { message: 'Не удалось удалить запись: ' + message },
      { status: 500 }
    );
  }
}
