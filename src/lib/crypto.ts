'use client';

/** Default PBKDF2 iterations for key derivation */
export const DEFAULT_ITERATIONS = 100000;

/** Supported PBKDF2 iteration presets */
export const ITERATION_PRESETS = [
  { value: 100000, label: '100 000 (быстрее)' },
  { value: 250000, label: '250 000' },
  { value: 500000, label: '500 000' },
  { value: 1000000, label: '1 000 000 (рекомендуется)' },
] as const;

// Function to derive a key from a password using PBKDF2
async function getKey(password: string, salt: Uint8Array, iterations: number = DEFAULT_ITERATIONS): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export interface EncryptionOptions {
  /** PBKDF2 iterations for key derivation (default: 100000) */
  iterations?: number;
}

/**
 * Encrypts a string data using a password.
 * Uses AES-GCM, a modern and secure authenticated encryption algorithm.
 * @param password The password to use for encryption.
 * @param data The string data to encrypt.
 * @param options Optional encryption settings (iterations for PBKDF2).
 * @returns An object containing the base64-encoded encrypted data, IV, and salt.
 */
/** Check if Web Crypto (SubtleCrypto) is available. Required for encryption. */
export function isEncryptionAvailable(): boolean {
  return typeof window !== 'undefined' && !!window.crypto?.subtle;
}

export async function encryptData(
  password: string, 
  data: string, 
  options?: EncryptionOptions
): Promise<{ encryptedData: string, iv: string, salt: string }> {
  if (!window.crypto?.subtle) {
    throw new Error(
      'CRYPTO_UNAVAILABLE: Шифрование недоступно. Подключитесь по HTTPS или localhost (не по IP по HTTP).'
    );
  }
  const iterations = options?.iterations ?? DEFAULT_ITERATIONS;
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const key = await getKey(password, salt, iterations);
  
  // Generate a random Initialization Vector (IV)
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();

  // Encrypt the data
  const encryptedContent = await window.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    enc.encode(data)
  );

  // Convert ArrayBuffers to Base64 strings for easy storage
  const encryptedData = btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(encryptedContent))));
  const ivString = btoa(String.fromCharCode.apply(null, Array.from(iv)));
  const saltString = btoa(String.fromCharCode.apply(null, Array.from(salt)));

  return { encryptedData, iv: ivString, salt: saltString };
}
