export type CertificateStatus = 'Valid' | 'Expiring Soon' | 'Expired';
export type CertificateType = 'TLS' | 'Code Signing' | 'S/MIME';

// This is the data structure for a certificate document in Firestore.
export interface Certificate {
  id: string; // The document ID from Firestore.
  userId: string;
  certificateName: string;
  issuer: string;
  validFrom: Date;
  validTo: Date;
  status: CertificateStatus;
  type: CertificateType;
  certificateData: string; // The raw certificate data string
  title?: string; // Должность (Subject T, OID 2.5.4.12)
  organization?: string; // Управление (Subject O, OID 2.5.4.10)
}

// This is the data structure for an operation log document in Firestore.
export interface Operation {
    id: string; // The document ID from Firestore.
    userId: string;
    certificateId: string;
    operation: string; // e.g., 'Добавлен сертификат'
    user: string; // For now, a string name. Later, could be a user ref.
    timestamp: Date;
    details: string;
}
