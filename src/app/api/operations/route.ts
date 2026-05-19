import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { generateUUID } from '@/lib/server-utils';

export async function GET() {
  try {
    const query = `
      SELECT 
        id, 
        user_id as "userId", 
        certificate_id as "certificateId", 
        operation, 
        "user",
        timestamp, 
        details 
      FROM operations 
      ORDER BY timestamp DESC
    `;
    const { rows } = await pool.query(query);
    const operationsWithUser = rows;
    return NextResponse.json(operationsWithUser);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isConnectionError = typeof message === 'string' &&
      (message.includes('ECONNREFUSED') || message.includes('connect'));
    console.error('API_ERROR: Failed to fetch operations.', { message });

    if (isConnectionError) {
      return NextResponse.json([], {
        headers: { 'X-Database-Status': 'disconnected' },
      });
    }
    return NextResponse.json({ message: 'Failed to fetch operations: ' + message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const newId = await generateUUID();

    const {
        userId,
        certificateId,
        operation,
        user,
        timestamp,
        details
    } = body;
    
    const query = `
      INSERT INTO operations (id, user_id, certificate_id, operation, "user", timestamp, details)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING 
        id, 
        user_id as "userId", 
        certificate_id as "certificateId", 
        operation, 
        "user", 
        timestamp, 
        details
    `;
    
    const values = [
        newId,
        userId,
        certificateId,
        operation,
        user,
        timestamp,
        details
    ];

    const { rows } = await pool.query(query, values);
    const newOperation = rows[0];

    return NextResponse.json(newOperation, { status: 201 });
  } catch (error: any) {
    console.error('API_ERROR: Failed to add operation.', {
        message: error.message,
        stack: error.stack,
      });
    return NextResponse.json({ message: 'Failed to add operation: ' + error.message }, { status: 500 });
  }
}
