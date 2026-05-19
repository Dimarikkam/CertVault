import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { computeCertKeyLinkHash, getSerialNumberFromCertData } from '@/lib/server-utils';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ message: 'Certificate ID is required' }, { status: 400 });
  }

  try {
    const body = await request.json();
    const { certificateData, certificateName, issuer, validFrom, validTo, title, organization } = body;

    if (!certificateData || typeof certificateData !== 'string') {
      return NextResponse.json({ message: 'certificateData is required' }, { status: 400 });
    }

    const serialNumber = getSerialNumberFromCertData(certificateData);
    const { rows: existing } = await pool.query(
      'SELECT id FROM certificates WHERE (certificate_data = $1 OR (serial_number IS NOT NULL AND serial_number = $2)) AND id != $3',
      [certificateData, serialNumber ?? '', id]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { message: 'Сертификат уже добавлен' },
        { status: 409 }
      );
    }

    const { rowCount } = await pool.query(
      `UPDATE certificates SET 
        certificate_data = $1, 
        certificate_name = COALESCE($2, certificate_name), 
        issuer = COALESCE($3, issuer), 
        valid_from = COALESCE($4, valid_from), 
        valid_to = COALESCE($5, valid_to),
        title = COALESCE($6, title),
        organization = COALESCE($7, organization),
        serial_number = COALESCE($8, serial_number)
       WHERE id = $9`,
      [
        certificateData,
        certificateName ?? null,
        issuer ?? null,
        validFrom ?? null,
        validTo ?? null,
        title ?? null,
        organization ?? null,
        serialNumber ?? null,
        id,
      ]
    );

    if (rowCount === 0) {
      return NextResponse.json({ message: 'Certificate not found' }, { status: 404 });
    }

    const { rows } = await pool.query(
      `SELECT id, user_id as "userId", certificate_name as "certificateName", issuer, valid_from as "validFrom", valid_to as "validTo", "type", certificate_data as "certificateData", title, organization FROM certificates WHERE id = $1`,
      [id]
    );
    return NextResponse.json(rows[0]);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('API_ERROR: Failed to update certificate.', { id, message });
    return NextResponse.json({ message: 'Failed to update certificate: ' + message }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: any) {
  const id = context.params.id;

  if (!id) {
    return NextResponse.json({ message: 'Certificate ID is required' }, { status: 400 });
  }

  try {
    try {
      const linkHash = computeCertKeyLinkHash(id);
      const { rows } = await pool.query('SELECT key_id FROM cert_key_links WHERE link_hash = $1', [linkHash]);
      for (const r of rows) {
        await pool.query('DELETE FROM private_keys WHERE id = $1', [r.key_id]);
      }
    } catch {
      // cert_key_links может отсутствовать (старая схема) или нет CERT_KEY_LINK_SECRET
    }

    const { rowCount } = await pool.query('DELETE FROM certificates WHERE id = $1', [id]);

    if (rowCount === 0) {
      return NextResponse.json({ message: 'Certificate not found' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Certificate deleted successfully' }, { status: 200 });
  } catch (error: any) {
    console.error('API_ERROR: Failed to delete certificate.', {
      id,
      message: error.message,
      stack: error.stack,
    });
    return NextResponse.json({ message: 'Failed to delete certificate: ' + error.message }, { status: 500 });
  }
}
