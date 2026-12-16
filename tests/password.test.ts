import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { timingSafeEqual, verifyPassword } from '../worker/lib/password';

// Same format as scripts/set-admin-password.mjs produces.
function hash(pw: string, iterations = 1000) {
  const salt = randomBytes(16);
  return `pbkdf2$${iterations}$${salt.toString('base64')}$${pbkdf2Sync(pw, salt, iterations, 32, 'sha256').toString('base64')}`;
}

describe('verifyPassword', () => {
  const stored = hash('correct horse battery');

  it('accepts the right password', async () => {
    expect(await verifyPassword('correct horse battery', stored)).toBe(true);
  });
  it('rejects a wrong password', async () => {
    expect(await verifyPassword('correct horse batter', stored)).toBe(false);
  });
  it('rejects a malformed stored hash', async () => {
    expect(await verifyPassword('anything', 'plain-text')).toBe(false);
  });
});

describe('timingSafeEqual', () => {
  it('compares byte arrays', () => {
    expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
    expect(timingSafeEqual(new Uint8Array([1]), new Uint8Array([1, 2]))).toBe(false);
  });
});
