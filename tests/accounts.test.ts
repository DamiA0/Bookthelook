import { describe, expect, it } from 'vitest';
import { canCustomerCancel, minutesUntil } from '../shared/time';
import { validateSignup } from '../worker/lib/customers';
import { hashPassword, verifyPassword } from '../worker/lib/password';

describe('minutesUntil', () => {
  it('counts across days', () => {
    expect(minutesUntil('2027-01-03', 600, { date: '2027-01-01', minutes: 600 })).toBe(2 * 1440);
    expect(minutesUntil('2027-01-01', 540, { date: '2027-01-01', minutes: 600 })).toBe(-60);
  });
});

describe('canCustomerCancel', () => {
  it('lets pending requests be cancelled until they start', () => {
    expect(canCustomerCancel('pending', 30)).toBe(true);
    expect(canCustomerCancel('pending', 0)).toBe(false);
  });
  it('lets confirmed bookings be cancelled only 48 hours or more ahead', () => {
    expect(canCustomerCancel('confirmed', 48 * 60)).toBe(true);
    expect(canCustomerCancel('confirmed', 48 * 60 - 1)).toBe(false);
  });
  it('never allows cancelling a declined or cancelled booking', () => {
    expect(canCustomerCancel('declined', 99999)).toBe(false);
    expect(canCustomerCancel('cancelled', 99999)).toBe(false);
  });
});

describe('validateSignup', () => {
  const ok = { name: 'Amara Okafor', email: 'amara@example.com', phone: '07700 900123', password: 'long enough pw' };
  it('accepts good details', () => expect(validateSignup(ok)).toBeNull());
  it('names the field that is wrong', () => {
    expect(validateSignup({ ...ok, email: 'nope' })?.field).toBe('email');
    expect(validateSignup({ ...ok, phone: '123' })?.field).toBe('phone');
    expect(validateSignup({ ...ok, password: 'short' })?.field).toBe('password');
    expect(validateSignup({ ...ok, name: 5 })?.field).toBe('name');
  });
});

describe('hashPassword', () => {
  it('produces a hash that verifies, with a new salt each time', async () => {
    const a = await hashPassword('correct horse', 1000);
    const b = await hashPassword('correct horse', 1000);
    expect(a).not.toBe(b);
    expect(await verifyPassword('correct horse', a)).toBe(true);
    expect(await verifyPassword('wrong horse', a)).toBe(false);
  });
});
