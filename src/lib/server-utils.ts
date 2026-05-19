import { randomUUID, createHmac } from "crypto";
import { Certificate as PkijsCertificate } from "pkijs";
import { fromBER } from "asn1js";

export async function generateUUID() {
  return randomUUID();
}

/**
 * Вычисляет HMAC-хеш для связи ключ↔сертификат.
 * В БД хранится только хеш — без секрета невозможно определить, какой ключ к какому сертификату относится.
 */
export function computeCertKeyLinkHash(certificateId: string): string {
  const secret = process.env.CERT_KEY_LINK_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "CERT_KEY_LINK_SECRET должен быть задан в .env.local (мин. 16 символов) для хранения связей ключ↔сертификат."
    );
  }
  return createHmac("sha256", secret).update(certificateId).digest("hex");
}

/**
 * Извлекает серийный номер из сертификата (base64) для проверки дубликатов.
 */
export function getSerialNumberFromCertData(certificateData: string): string | null {
  try {
    const base64 = String(certificateData).replace(/-----[^-]+-----/g, "").replace(/\s/g, "");
    const buffer = Buffer.from(base64, "base64");
    const asn1 = fromBER(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
    if (asn1.offset === -1) return null;
    const cert = new PkijsCertificate({ schema: asn1.result });
    const sn = cert.serialNumber;
    if (!sn?.valueBlock?.valueHex) return null;
    const hex = sn.valueBlock.valueHex;
    const arr = hex instanceof ArrayBuffer ? new Uint8Array(hex) : hex;
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  } catch {
    return null;
  }
}
