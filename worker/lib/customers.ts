import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { sign, verify } from 'hono/jwt';
import type { Customer } from '../../shared/types';
import { clearFailures, isLockedOut, recordFailure } from './auth';
import { hashPassword, verifyPassword } from './password';

// Customer accounts. Same building blocks as the admin sign-in (PBKDF2 password
// hashes, a signed token in an HttpOnly cookie), kept separate on purpose:
// - a different cookie name,
// - tokens signed with a different key, so a customer token can never pass the admin check,
// - their own failed-attempt counter.

const COOKIE = 'btl_customer';
const SESSION_SECONDS = 30 * 24 * 60 * 60; // stay signed in for 30 days
const SCOPE = 'customer';
// A real hash of a random password, checked when the email doesn't exist,
// so a wrong email takes as long as a wrong password.
const DUMMY_HASH = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

type C = Context<{ Bindings: Env }>;
type Row = { id: string; email: string; name: string; phone: string; password_hash: string };

const key = (env: Env) => {
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET is not set');
  return `${env.SESSION_SECRET}:customer`;
};
const now = () => Math.floor(Date.now() / 1000);
const toCustomer = (r: Row): Customer => ({ id: r.id, email: r.email, name: r.name, phone: r.phone });

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 10;

export type SignupInput = { name?: unknown; email?: unknown; phone?: unknown; password?: unknown };

/** Returns { error, field } if the sign-up details aren't valid. */
export function validateSignup(b: SignupInput): { error: string; field: string } | null {
  if (typeof b.name !== 'string' || b.name.trim().length < 2 || b.name.length > 80) return { field: 'name', error: 'Please enter your name.' };
  if (typeof b.email !== 'string' || !EMAIL.test(b.email.trim()) || b.email.length > 120) return { field: 'email', error: 'Please enter a valid email address.' };
  const digits = typeof b.phone === 'string' ? b.phone.replace(/\D/g, '') : '';
  if (digits.length < 10 || digits.length > 15) return { field: 'phone', error: 'Please enter a valid mobile number.' };
  if (typeof b.password !== 'string' || b.password.length < MIN_PASSWORD || b.password.length > 200) return { field: 'password', error: `Use a password of at least ${MIN_PASSWORD} characters.` };
  return null;
}

async function startSession(c: C, id: string) {
  const token = await sign({ sub: id, role: 'customer', exp: now() + SESSION_SECONDS }, key(c.env), 'HS256');
  setCookie(c, COOKIE, token, { httpOnly: true, secure: true, sameSite: 'Strict', path: '/api', maxAge: SESSION_SECONDS });
}

export function endSession(c: C) {
  deleteCookie(c, COOKIE, { path: '/api', secure: true });
}

/** Creates an account and signs the customer in. Returns null if the email is already registered. */
export async function signup(c: C, b: Required<{ [K in keyof SignupInput]: string }>): Promise<Customer | null> {
  const row: Row = {
    id: crypto.randomUUID(), email: b.email.trim().toLowerCase(), name: b.name.trim(), phone: b.phone.trim(),
    password_hash: await hashPassword(b.password),
  };
  const res = await c.env.DB.prepare('INSERT INTO customers (id, email, name, phone, password_hash) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(email) DO NOTHING')
    .bind(row.id, row.email, row.name, row.phone, row.password_hash).run();
  if (!res.meta.changes) return null;
  await startSession(c, row.id);
  return toCustomer(row);
}

/** Checks email + password. Returns 'locked' after too many failures from this IP. */
export async function login(c: C, email: string, password: string): Promise<Customer | null | 'locked'> {
  if (await isLockedOut(c, SCOPE)) return 'locked';
  const row = await c.env.DB.prepare('SELECT * FROM customers WHERE email = ?1').bind(email.trim().toLowerCase()).first<Row>();
  const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) { await recordFailure(c, SCOPE); return null; }
  await clearFailures(c, SCOPE);
  await startSession(c, row.id);
  return toCustomer(row);
}

/** The signed-in customer, or null. */
export async function currentCustomer(c: C): Promise<Customer | null> {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  try {
    const p = await verify(token, key(c.env), 'HS256');
    if (p.role !== 'customer' || typeof p.sub !== 'string') return null;
    const row = await c.env.DB.prepare('SELECT * FROM customers WHERE id = ?1').bind(p.sub).first<Row>();
    return row ? toCustomer(row) : null;
  } catch {
    return null;
  }
}
