// Password checking with PBKDF2 (built into the Workers runtime, no library needed).
// Stored format: pbkdf2$<iterations>$<salt base64>$<hash base64>
// The same format is produced by scripts/set-admin-password.mjs.

const b64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iter, salt, hash] = stored.split('$');
  if (scheme !== 'pbkdf2' || !iter || !salt || !hash) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: b64(salt), iterations: Number(iter) },
    key,
    256
  );
  return timingSafeEqual(new Uint8Array(bits), b64(hash));
}

// Compares every byte so the time taken doesn't reveal how much matched.
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
