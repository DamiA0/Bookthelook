import { Hono, type Context } from 'hono';
import { csrf } from 'hono/csrf';
import { isDate } from '../../shared/time';
import type { AdminBooking, BookingAction, Channel, CustomMessage, OutboxMessage, Schedule, WeeklyHours } from '../../shared/types';
import { addonsFor } from '../lib/bookingAddons';
import { loadBooking, SELECT, toAdmin, type Row } from '../lib/bookings';
import { notify, notifyCustom } from '../lib/notify';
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


adminRoutes.get('/bookings', async (c) => {
  const { results } = await c.env.DB.prepare(`${SELECT} ORDER BY b.date DESC, b.start_min DESC LIMIT 1000`).all<Row>();
  const addons = await addonsFor(c.env.DB, results.map((r) => r.id));
  return c.json(results.map((r) => toAdmin(r, addons.get(r.id))));
});

// Must come before /bookings/:id/:action, or "message" would be treated as an action.
const CHANNELS: Channel[] = ['email', 'sms'];

// The owner writes their own message to a customer, by email, text or both.
adminRoutes.post('/bookings/:id/message', async (c) => {
  const { channels, subject = '', body: text = '' } = await body<Partial<CustomMessage>>(c);
  const chosen = Array.isArray(channels) ? CHANNELS.filter((ch) => channels.includes(ch)) : [];
  if (!chosen.length) return c.json({ error: 'Choose email, text or both.' }, 400);
  if (typeof text !== 'string' || !text.trim() || text.length > 1000) return c.json({ error: 'Write a message (1000 characters max).' }, 400);
  if (typeof subject !== 'string' || subject.length > 120) return c.json({ error: 'Subject is too long (120 characters max).' }, 400);
  const booking = await loadBooking(c.env.DB, c.req.param('id'));
  if (!booking) return c.json({ error: 'Booking not found' }, 404);
  const sent = await notifyCustom(c.env, booking, chosen, subject.trim() || 'A message from the studio', text);
  return c.json(sent, 201);
});

// Allowed status changes: confirm or decline a request; cancel a request or confirmed booking.
const NEXT: Record<BookingAction, { from: AdminBooking['status'][]; to: 'confirmed' | 'declined' | 'cancelled' }> = {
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
      `UPDATE bookings SET status = ?1, owner_note = ?2, decided_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
         cancelled_by = CASE WHEN ?1 = 'cancelled' THEN 'studio' ELSE cancelled_by END
       WHERE id = ?3 AND status IN (${rule.from.map((s) => `'${s}'`).join(',')})`
    ).bind(rule.to, String(note).trim(), id),
  ];
  // Declining or cancelling releases the booking's time blocks so others can book them.
  if (rule.to !== 'confirmed') stmts.push(db.prepare('DELETE FROM booking_slots WHERE booking_id = ?1').bind(id));

  const [update] = await db.batch(stmts);
  if (!update.meta.changes) return c.json({ error: `This booking can't be ${rule.to} (it may already have been changed).` }, 409);
  const booking = (await loadBooking(db, id))!;
  // Email + text to the customer, including the owner's note if there is one.
  await notify(c.env, booking, rule.to, String(note));
  return c.json(booking);
});

// ---- Messages ----

// Everything sent recently (newest first), without the HTML bodies to keep it light.
adminRoutes.get('/messages', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT m.id, m.booking_id, m.channel, m.kind, m.to_addr, m.subject, m.body_text, m.delivery, m.created_at, b.ref, b.customer_name
     FROM messages m JOIN bookings b ON b.id = m.booking_id ORDER BY m.created_at DESC LIMIT 300`
  ).all<Record<string, string>>();
  const list: OutboxMessage[] = results.map((r) => ({
    id: r.id, bookingId: r.booking_id, channel: r.channel as Channel, kind: r.kind as OutboxMessage['kind'], to: r.to_addr,
    subject: r.subject, text: r.body_text, delivery: r.delivery as OutboxMessage['delivery'], createdAt: r.created_at,
    ref: r.ref, customerName: r.customer_name,
  }));
  return c.json(list);
});

// One message with its HTML, for the preview.
adminRoutes.get('/messages/:id', async (c) => {
  const r = await c.env.DB.prepare('SELECT body_html, body_text FROM messages WHERE id = ?1').bind(c.req.param('id')).first<{ body_html: string | null; body_text: string }>();
  if (!r) return c.json({ error: 'Not found' }, 404);
  return c.json({ html: r.body_html, text: r.body_text });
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
