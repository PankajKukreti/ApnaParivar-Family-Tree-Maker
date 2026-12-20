/**
 * Locks a family tree with a password before it leaves this device.
 * AES-256-GCM, key from the password with PBKDF2 (SHA-256, 210,000 rounds).
 * What is stored online cannot be read without the password — not even by the app owner.
 */

const ITERATIONS = 210_000;

function toB64(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => {
    s += String.fromCharCode(b);
  });
  return btoa(s);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface LockedData {
  cipher: string;
  iv: string;
  salt: string;
  iterations: number;
}

export async function lockWithPassword(plainText: string, password: string): Promise<LockedData> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plainText))
  );
  return { cipher: toB64(cipher), iv: toB64(iv), salt: toB64(salt), iterations: ITERATIONS };
}

/** Returns null when the password is wrong */
export async function unlockWithPassword(locked: LockedData, password: string): Promise<string | null> {
  try {
    const key = await deriveKey(password, fromB64(locked.salt), locked.iterations || ITERATIONS);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(locked.iv) }, key, fromB64(locked.cipher));
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

/** Short random link id that cannot be guessed, e.g. "dhyani-7k2f9qwx" */
export function makeShareId(title: string): string {
  const slug =
    title
      .toLowerCase()
      .replace(/family tree/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 20) || 'family';
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  const rnd = crypto.getRandomValues(new Uint8Array(10));
  let id = '';
  rnd.forEach((b) => {
    id += alphabet[b % alphabet.length];
  });
  return `${slug}-${id}`;
}
