import { Hono, type Context } from 'hono';
import { csrf } from 'hono/csrf';
import { isDate } from '../../shared/time';
import type { AdminBooking, BookingAction, Schedule, WeeklyHours } from '../../shared/types';
import { addonsFor } from '../lib/bookingAddons';
import { checkLogin, endSession, isAdmin, isLockedOut, requireAdmin, startSession } from '../lib/auth';

export const adminRoutes = new Hono<{ Bindings: Env }>();

// Reads the JSON body; an empty or broken body becomes {} so validation can reject it.
const body = <T,>(c: Context) => c.req.json<T>().catch(() => ({}) as T);

// Rejects form posts from other websites (checks the Origin header).
adminRoutes.use('*', csrf());

adminRoutes.post('/login', async (c) => {
  if (!c.env.ADMIN_EMAIL || !c.env.ADMIN_PASSWORD_HASH || !c.env.SESSION_SECRET) {
    return c.json({ error: 'Studio sign-in has not been set up yet.' }, 503);
  }
  if (await isLockedOut(c)) return c.json({ error: 'Too many attempts. Please wait 15 minutes and try again.' }, 429);
  const { email = '', password = '' } = await body<{ email?: string; password?: string }>(c);
  if (!(await checkLogin(c, String(email), String(password)))) return c.json({ error: 'Email or password is incorrect.' }, 401);
  await startSession(c);
  return c.json({ ok: true });
});

adminRoutes.post('/logout', (c) => {
  endSession(c);
  return c.json({ ok: true });
});

adminRoutes.get('/me', async (c) => c.json({ admin: await isAdmin(c) }));

// Everything below needs a signed-in admin.
adminRoutes.use('*', requireAdmin);

type Row = {
  id: string; ref: string; service_id: string; service_name: string; date: string; start_min: number; duration_min: number;
  price_pence: number; customer_name: string; customer_email: string; customer_phone: string; notes: string;
  status: AdminBooking['status']; has_tbc: number; owner_note: string; created_at: string; decided_at: string | null;
};
const toAdmin = (r: Row, addons: AdminBooking['addons'] = []): AdminBooking => ({
  id: r.id, ref: r.ref, serviceId: r.service_id, serviceName: r.service_name, date: r.date, startMin: r.start_min,
  durationMin: r.duration_min, pricePence: r.price_pence, hasTbc: !!r.has_tbc, addons, name: r.customer_name, email: r.customer_email,
  phone: r.customer_phone, notes: r.notes, status: r.status, ownerNote: r.owner_note, createdAt: r.created_at, decidedAt: r.decided_at,
});
const SELECT = `SELECT b.*, s.name AS service_name FROM bookings b JOIN services s ON s.id = b.service_id`;

adminRoutes.get('/bookings', async (c) => {
  const { results } = await c.env.DB.prepare(`${SELECT} ORDER BY b.date DESC, b.start_min DESC LIMIT 1000`).all<Row>();
  const addons = await addonsFor(c.env.DB, results.map((r) => r.id));
  return c.json(results.map((r) => toAdmin(r, addons.get(r.id))));
});

// Allowed status changes: confirm or decline a request; cancel a request or confirmed booking.
const NEXT: Record<BookingAction, { from: AdminBooking['status'][]; to: AdminBooking['status'] }> = {
  confirm: { from: ['pending'], to: 'confirmed' },
  decline: { from: ['pending'], to: 'declined' },
  cancel: { from: ['pending', 'confirmed'], to: 'cancelled' },
};

adminRoutes.post('/bookings/:id/:action', async (c) => {
  const action = c.req.param('action') as BookingAction;
  const rule = NEXT[action];
  if (!rule) return c.json({ error: 'Unknown action' }, 400);
  const { note = '' } = await body<{ note?: string }>(c);
  if (String(note).length > 600) return c.json({ error: 'Note is too long (600 characters max).' }, 400);

  const db = c.env.DB;
  const id = c.req.param('id');
  const stmts = [
    // The status check is inside the UPDATE, so two clicks can't apply twice.
    db.prepare(
      `UPDATE bookings SET status = ?1, owner_note = ?2, decided_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
       WHERE id = ?3 AND status IN (${rule.from.map((s) => `'${s}'`).join(',')})`
    ).bind(rule.to, String(note).trim(), id),
  ];
  // Declining or cancelling releases the booking's time blocks so others can book them.
  if (rule.to !== 'confirmed') stmts.push(db.prepare('DELETE FROM booking_slots WHERE booking_id = ?1').bind(id));

  const [update] = await db.batch(stmts);
  if (!update.meta.changes) return c.json({ error: `This booking can't be ${rule.to} (it may already have been changed).` }, 409);
  const row = await db.prepare(`${SELECT} WHERE b.id = ?1`).bind(id).first<Row>();
  return c.json(toAdmin(row!, (await addonsFor(db, [id])).get(id)));
});

// ---- Owner's schedule: weekly hours and days off ----

async function schedule(db: D1Database): Promise<Schedule> {
  const [h, t] = await db.batch([
    db.prepare('SELECT weekday, open_min, close_min FROM weekly_hours ORDER BY weekday'),
    db.prepare(
      `SELECT t.date, t.reason, (SELECT COUNT(*) FROM bookings b WHERE b.date = t.date AND b.status IN ('pending','confirmed')) AS bookings
       FROM time_off t WHERE t.date >= date('now', '-1 day') ORDER BY t.date`
    ),
  ]);
  const hours = (h.results as { weekday: number; open_min: number | null; close_min: number | null }[]).map((r) =>
    r.open_min == null || r.close_min == null ? null : { openMin: r.open_min, closeMin: r.close_min }
  );
  return { hours, timeOff: t.results as Schedule['timeOff'] };
}

adminRoutes.get('/schedule', async (c) => c.json(await schedule(c.env.DB)));

adminRoutes.put('/hours', async (c) => {
  const { hours } = await body<{ hours?: WeeklyHours }>(c);
  const valid = Array.isArray(hours) && hours.length === 7 && hours.every((h) =>
    h === null || (Number.isInteger(h.openMin) && Number.isInteger(h.closeMin) && h.openMin >= 0 && h.closeMin <= 1440 && h.openMin < h.closeMin && h.openMin % 30 === 0 && h.closeMin % 30 === 0)
  );
  if (!valid) return c.json({ error: 'Each working day needs a start time before its finish time, on the half hour.' }, 400);
  const db = c.env.DB;
  await db.batch(hours!.map((h, weekday) =>
    db.prepare('UPDATE weekly_hours SET open_min = ?1, close_min = ?2 WHERE weekday = ?3').bind(h?.openMin ?? null, h?.closeMin ?? null, weekday)
  ));
  return c.json(await schedule(db));
});

adminRoutes.post('/time-off', async (c) => {
  const { date = '', reason = '' } = await body<{ date?: string; reason?: string }>(c);
  if (!isDate(String(date))) return c.json({ error: 'Choose a valid date.' }, 400);
  await c.env.DB.prepare('INSERT INTO time_off (date, reason) VALUES (?1, ?2) ON CONFLICT(date) DO UPDATE SET reason = ?2')
    .bind(date, String(reason).trim().slice(0, 80) || null).run();
  return c.json(await schedule(c.env.DB));
});

adminRoutes.delete('/time-off/:date', async (c) => {
  await c.env.DB.prepare('DELETE FROM time_off WHERE date = ?1').bind(c.req.param('date')).run();
  return c.json(await schedule(c.env.DB));
});
