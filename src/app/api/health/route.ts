import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  try {
    const result = await pool.query('SELECT 1 as ok');
    return NextResponse.json({
      status: 'ok',
      database: 'connected',
      check: result.rows[0]?.ok === 1,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { status: 'error', database: 'disconnected', error: message },
      { status: 503 }
    );
  }
}
