import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { generateUUID, computeCertKeyLinkHash } from '@/lib/server-utils';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: certificateId } = await context.params;
  if (!certificateId) {
    return NextResponse.json({ message: 'Certificate ID is required' }, { status: 400 });
  }

  try {
    const linkHash = computeCertKeyLinkHash(certificateId);
    const { rows } = await pool.query(
      `SELECT pk.id, pk.file_name as "fileName", pk.key_data as "keyData" 
       FROM private_keys pk 
       JOIN cert_key_links ckl ON pk.id = ckl.key_id 
       WHERE ckl.link_hash = $1`,
      [linkHash]
    );
    return NextResponse.json(rows);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to fetch private keys.', { certificateId, message });
    return NextResponse.json({ message: 'Failed to fetch private keys: ' + message }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: certificateId } = await context.params;

  if (!certificateId) {
    return NextResponse.json({ message: 'Certificate ID is required' }, { status: 400 });
  }

  try {
    const linkHash = computeCertKeyLinkHash(certificateId);

    const body = await request.json();
    const { keys } = body as { keys: Array<{ fileName: string; content: string }> };

    if (!Array.isArray(keys) || keys.length === 0) {
      return NextResponse.json({ message: 'Keys array is required' }, { status: 400 });
    }

    if (keys.length > 6) {
      return NextResponse.json({ message: 'Maximum 6 private keys allowed' }, { status: 400 });
    }

    const { rowCount } = await pool.query(
      'SELECT 1 FROM certificates WHERE id = $1',
      [certificateId]
    );
    if (rowCount === 0) {
      return NextResponse.json({ message: 'Certificate not found' }, { status: 404 });
    }

    for (const key of keys) {
      const { fileName, content } = key;
      if (!fileName || typeof content !== 'string') continue;
      const keyId = await generateUUID();
      await pool.query(
        'INSERT INTO private_keys (id, file_name, key_data) VALUES ($1, $2, $3)',
        [keyId, fileName, content]
      );
      await pool.query(
        'INSERT INTO cert_key_links (link_hash, key_id) VALUES ($1, $2)',
        [linkHash, keyId]
      );
    }

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to add private keys.', { certificateId, message });
    return NextResponse.json({ message: 'Failed to add private keys: ' + message }, { status: 500 });
  }
}
