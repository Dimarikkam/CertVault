import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ message: 'ID пользователя обязателен.' }, { status: 400 });
  }
  try {
    const { rowCount } = await pool.query('DELETE FROM app_users WHERE id = $1', [id]);
    if (rowCount === 0) {
      return NextResponse.json({ message: 'Пользователь не найден.' }, { status: 404 });
    }
    return NextResponse.json({ message: 'Пользователь удалён из системы.' }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to delete app user.', { id, message });
    return NextResponse.json(
      { message: 'Не удалось удалить пользователя: ' + message },
      { status: 500 }
    );
  }
}
