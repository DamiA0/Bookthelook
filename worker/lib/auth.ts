import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { sign, verify } from 'hono/jwt';
import { verifyPassword } from './password';

// Admin sign-in. After a correct email + password the browser gets a signed
// token in an HttpOnly cookie (JavaScript on the page can't read it), valid
// for 8 hours. Every /api/admin request checks that token.

const COOKIE = 'btl_admin';
const SESSION_SECONDS = 8 * 60 * 60;
const MAX_FAILURES = 5;
const WINDOW_SECONDS = 15 * 60;

type C = Context<{ Bindings: Env }>;
const now = () => Math.floor(Date.now() / 1000);
const ipOf = (c: C) => c.req.header('CF-Connecting-IP') ?? 'local';

/** Key for the failed-attempt counter: the admin form uses the plain IP, other forms add a prefix. */
const attemptKey = (c: C, scope: string) => (scope ? `${scope}:${ipOf(c)}` : ipOf(c));

/** True if this IP has had too many failed attempts recently on this sign-in form. */
export async function isLockedOut(c: C, scope = ''): Promise<boolean> {
  const row = await c.env.DB.prepare('SELECT failures, first_at FROM login_attempts WHERE ip = ?1').bind(attemptKey(c, scope)).first<{ failures: number; first_at: number }>();
  return !!row && row.failures >= MAX_FAILURES && now() - row.first_at < WINDOW_SECONDS;
}

export async function recordFailure(c: C, scope = '') {
  // Start a new window if the old one has expired, otherwise count up.
  await c.env.DB.prepare(
    `INSERT INTO login_attempts (ip, failures, first_at) VALUES (?1, 1, ?2)
     ON CONFLICT(ip) DO UPDATE SET
       failures = CASE WHEN ?2 - first_at >= ?3 THEN 1 ELSE failures + 1 END,
       first_at = CASE WHEN ?2 - first_at >= ?3 THEN ?2 ELSE first_at END`
  ).bind(attemptKey(c, scope), now(), WINDOW_SECONDS).run();
}

export async function clearFailures(c: C, scope = '') {
  await c.env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?1').bind(attemptKey(c, scope)).run();
}

export async function checkLogin(c: C, email: string, password: string): Promise<boolean> {
  const { ADMIN_EMAIL, ADMIN_PASSWORD_HASH } = c.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD_HASH) throw new Error('Admin login is not configured (run npm run admin:password).');
  // Always run the slow hash check, even for a wrong email, so timing gives nothing away.
  const passOk = await verifyPassword(password, ADMIN_PASSWORD_HASH);
  const ok = passOk && email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
  if (ok) await clearFailures(c);
  else await recordFailure(c);
  return ok;
}

export async function startSession(c: C) {
  const token = await sign({ sub: 'admin', exp: now() + SESSION_SECONDS }, c.env.SESSION_SECRET, 'HS256');
  setCookie(c, COOKIE, token, { httpOnly: true, secure: true, sameSite: 'Strict', path: '/api', maxAge: SESSION_SECONDS });
}

export function endSession(c: C) {
  deleteCookie(c, COOKIE, { path: '/api', secure: true });
}

export async function isAdmin(c: C): Promise<boolean> {
  const token = getCookie(c, COOKIE);
  if (!token || !c.env.SESSION_SECRET) return false;
  try {
    const payload = await verify(token, c.env.SESSION_SECRET, 'HS256'); // also checks it hasn't expired
    return payload.sub === 'admin';
  } catch {
    return false;
  }
}

/** Blocks the request unless the admin is signed in. */
export const requireAdmin: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  if (!(await isAdmin(c))) return c.json({ error: 'Please sign in.' }, 401);
  await next();
};
