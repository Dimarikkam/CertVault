import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import type { Certificate, CertificateStatus } from '@/lib/types';
import { generateUUID, getSerialNumberFromCertData } from '@/lib/server-utils';

// Helper function to calculate status
const getStatus = (validTo: Date): CertificateStatus => {
    const now = new Date();
    if (validTo < now) {
      return 'Expired';
    }
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(now.getDate() + 30);
    if (validTo < thirtyDaysFromNow) {
      return 'Expiring Soon';
    }
    return 'Valid';
  };

export async function GET() {
  try {
    const query = `
      SELECT 
        id, 
        user_id as "userId", 
        certificate_name as "certificateName", 
        issuer, 
        valid_from as "validFrom", 
        valid_to as "validTo", 
        "type", 
        certificate_data as "certificateData",
        title,
        organization
      FROM certificates 
      ORDER BY valid_to ASC
    `;

    const { rows } = await pool.query(query);

    const certificatesWithStatus = rows.map(cert => ({
        ...cert,
        status: getStatus(new Date(cert.validTo))
    }));

    return NextResponse.json(certificatesWithStatus);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const isConnectionError = typeof message === 'string' &&
      (message.includes('ECONNREFUSED') || message.includes('connect'));
    console.error('API_ERROR: Failed to fetch certificates.', { message });

    if (isConnectionError) {
      return NextResponse.json([], {
        headers: { 'X-Database-Status': 'disconnected' },
      });
    }
    return NextResponse.json({ message: 'Failed to fetch certificates: ' + message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
        userId,
        certificateName,
        issuer,
        validFrom,
        validTo,
        type,
        certificateData,
        title,
        organization
    } = body;

    if (!certificateData || typeof certificateData !== 'string') {
      return NextResponse.json({ message: 'certificateData is required' }, { status: 400 });
    }

    const serialNumber = getSerialNumberFromCertData(certificateData);
    const { rows: existing } = await pool.query(
      'SELECT id FROM certificates WHERE certificate_data = $1 OR (serial_number IS NOT NULL AND serial_number = $2)',
      [certificateData, serialNumber ?? '']
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { message: 'Сертификат уже добавлен' },
        { status: 409 }
      );
    }

    const newId = await generateUUID();
    
    const query = `
      INSERT INTO certificates (id, user_id, certificate_name, issuer, valid_from, valid_to, "type", certificate_data, title, organization, serial_number)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING 
        id, 
        user_id as "userId", 
        certificate_name as "certificateName", 
        issuer, 
        valid_from as "validFrom", 
        valid_to as "validTo", 
        "type", 
        certificate_data as "certificateData",
        title,
        organization
    `;
    
    const values = [
        newId,
        userId,
        certificateName,
        issuer,
        validFrom,
        validTo,
        type,
        certificateData,
        title ?? null,
        organization ?? null,
        serialNumber ?? null
    ];

    const { rows } = await pool.query(query, values);
    const newCertificate = {
        ...rows[0],
        status: getStatus(new Date(rows[0].validTo))
    };

    return NextResponse.json(newCertificate, { status: 201 });
  } catch (error: any) {
    console.error('API_ERROR: Failed to add certificate.', {
      message: error.message,
      stack: error.stack,
    });
    return NextResponse.json({ message: 'Failed to add certificate: ' + error.message }, { status: 500 });
  }
}
