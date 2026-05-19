import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ message: 'ID устройства обязателен.' }, { status: 400 });
  }
  try {
    const { rowCount } = await pool.query('DELETE FROM app_skzi_devices WHERE id = $1', [id]);
    if (rowCount === 0) {
      return NextResponse.json({ message: 'Устройство не найдено.' }, { status: 404 });
    }
    return NextResponse.json({ message: 'Устройство удалено из системы.' }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to delete SKZI device.', { id, message });
    return NextResponse.json(
      { message: 'Не удалось удалить устройство: ' + message },
      { status: 500 }
    );
  }
}
