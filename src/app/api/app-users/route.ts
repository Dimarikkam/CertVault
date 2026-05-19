import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { generateUUID } from '@/lib/server-utils';
import { ensureAppUsersJobTitleColumn } from '@/lib/ensure-app-users-schema';

export async function GET() {
  try {
    await ensureAppUsersJobTitleColumn();
    const { rows } = await pool.query(
      `SELECT id, first_name as "firstName", last_name as "lastName", patronymic,
              job_title as "jobTitle", created_at as "createdAt"
       FROM app_users
       ORDER BY created_at DESC`
    );
    return NextResponse.json(rows);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isConnectionError = typeof message === 'string' &&
      (message.includes('ECONNREFUSED') || message.includes('connect') || message.includes('relation "app_users" does not exist'));
    if (isConnectionError) {
      return NextResponse.json([], { headers: { 'X-Database-Status': 'disconnected' } });
    }
    console.error('API_ERROR: Failed to fetch app users.', { message });
    return NextResponse.json({ message: 'Failed to fetch users: ' + message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureAppUsersJobTitleColumn();
    const body = await request.json();
    const { firstName, lastName, patronymic, jobTitle } = body;
    if (!firstName || typeof firstName !== 'string' || !lastName || typeof lastName !== 'string') {
      return NextResponse.json(
        { message: 'Имя и Фамилия обязательны.' },
        { status: 400 }
      );
    }
    const id = await generateUUID();
    const jobTitleVal =
      jobTitle != null && String(jobTitle).trim() !== '' ? String(jobTitle).trim() : null;
    await pool.query(
      `INSERT INTO app_users (id, first_name, last_name, patronymic, job_title)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, firstName.trim(), lastName.trim(), patronymic != null ? String(patronymic).trim() : null, jobTitleVal]
    );
    const { rows } = await pool.query(
      `SELECT id, first_name as "firstName", last_name as "lastName", patronymic,
              job_title as "jobTitle", created_at as "createdAt"
       FROM app_users WHERE id = $1`,
      [id]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to add app user.', { message });
    return NextResponse.json({ message: 'Не удалось добавить пользователя: ' + message }, { status: 500 });
  }
}
