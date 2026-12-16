import { Hono } from 'hono';
import { csrf } from 'hono/csrf';
import { canCustomerCancel, minutesUntil, nowIn } from '../../shared/time';
import type { CustomerBooking } from '../../shared/types';
import { addonsFor } from '../lib/bookingAddons';
import { loadBooking, SELECT, toAdmin, type Row } from '../lib/bookings';
import { currentCustomer, endSession, login, signup, validateSignup, type SignupInput } from '../lib/customers';
import { notify } from '../lib/notify';

// Customer accounts: sign up, sign in, see and cancel your own bookings.
export const accountRoutes = new Hono<{ Bindings: Env }>();
accountRoutes.use('*', csrf());

// Sessions are signed with SESSION_SECRET (set by `npm run admin:password`). Until it exists, say so clearly.
accountRoutes.use('/signup', async (c, next) => (c.env.SESSION_SECRET ? next() : c.json({ error: "Accounts aren't switched on yet on this demo. Please try again later." }, 503)));
accountRoutes.use('/login', async (c, next) => (c.env.SESSION_SECRET ? next() : c.json({ error: "Accounts aren't switched on yet on this demo. Please try again later." }, 503)));

accountRoutes.post('/signup', async (c) => {
  const b = await c.req.json<SignupInput>().catch(() => ({}) as SignupInput);
  const invalid = validateSignup(b);
  if (invalid) return c.json(invalid, 400);
  const customer = await signup(c, b as Required<Record<keyof SignupInput, string>>);
  if (!customer) return c.json({ error: 'An account with this email already exists. Try signing in instead.', field: 'email' }, 409);
  return c.json(customer, 201);
});

accountRoutes.post('/login', async (c) => {
  const { email, password } = await c.req.json<{ email?: unknown; password?: unknown }>().catch(() => ({ email: undefined, password: undefined }));
  if (typeof email !== 'string' || typeof password !== 'string') return c.json({ error: 'Enter your email and password.' }, 400);
  const result = await login(c, email, password);
  if (result === 'locked') return c.json({ error: 'Too many attempts. Please wait 15 minutes and try again.' }, 429);
  if (!result) return c.json({ error: 'Email or password is incorrect.' }, 401);
  return c.json(result);
});

accountRoutes.post('/logout', (c) => { endSession(c); return c.json({ ok: true }); });

accountRoutes.get('/me', async (c) => c.json({ customer: await currentCustomer(c) }));

const SIGN_IN = { error: 'Please sign in to continue.' };

const toCustomerBooking = (r: Row, addons: CustomerBooking['addons'], now: { date: string; minutes: number }): CustomerBooking => {
  const a = toAdmin(r, addons);
  return {
    id: a.id, ref: a.ref, serviceId: a.serviceId, serviceName: a.serviceName, date: a.date, startMin: a.startMin, durationMin: a.durationMin,
    pricePence: a.pricePence, hasTbc: a.hasTbc, addons: a.addons, name: a.name, status: a.status, cancelledBy: a.cancelledBy,
    cancellable: canCustomerCancel(a.status, minutesUntil(a.date, a.startMin, now)),
  };
};

// The signed-in customer's bookings, soonest first.
accountRoutes.get('/bookings', async (c) => {
  const me = await currentCustomer(c);
  if (!me) return c.json(SIGN_IN, 401);
  const { results } = await c.env.DB.prepare(`${SELECT} WHERE b.customer_id = ?1 ORDER BY b.date, b.start_min LIMIT 200`).bind(me.id).all<Row>();
  const addons = await addonsFor(c.env.DB, results.map((r) => r.id));
  const now = nowIn(c.env.STUDIO_TZ);
  return c.json(results.map((r) => toCustomerBooking(r, addons.get(r.id) ?? [], now)));
});

// Cancel your own booking (pending any time before it starts; confirmed up to 48 hours before).
accountRoutes.post('/bookings/:id/cancel', async (c) => {
  const me = await currentCustomer(c);
  if (!me) return c.json(SIGN_IN, 401);
  const db = c.env.DB;
  const id = c.req.param('id');
  const booking = await loadBooking(db, id);
  // Someone else's booking looks the same as a missing one, so ids can't be probed.
  const owner = await db.prepare('SELECT customer_id FROM bookings WHERE id = ?1').bind(id).first<{ customer_id: string | null }>();
  if (!booking || owner?.customer_id !== me.id) return c.json({ error: 'Booking not found' }, 404);

  if (!canCustomerCancel(booking.status, minutesUntil(booking.date, booking.startMin, nowIn(c.env.STUDIO_TZ)))) {
    return c.json({ error: booking.status === 'confirmed'
      ? "It's less than 48 hours until this appointment, so it can't be cancelled online. Please call the studio on +44 7700 900000."
      : 'This booking can no longer be cancelled.' }, 409);
  }

  const [update] = await db.batch([
    // The status check inside the UPDATE stops a double cancel (or a clash with the studio deciding at the same moment).
    db.prepare(
      `UPDATE bookings SET status = 'cancelled', cancelled_by = 'customer', decided_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
       WHERE id = ?1 AND customer_id = ?2 AND status = ?3`
    ).bind(id, me.id, booking.status),
    db.prepare('DELETE FROM booking_slots WHERE booking_id = ?1 AND EXISTS (SELECT 1 FROM bookings WHERE id = ?1 AND status = \'cancelled\')').bind(id),
  ]);
  if (!update.meta.changes) return c.json({ error: 'This booking has just been changed. Please refresh.' }, 409);

  const cancelled = (await loadBooking(db, id))!;
  await notify(c.env, cancelled, 'cancelled', '', { byCustomer: true });
  const row = await db.prepare(`${SELECT} WHERE b.id = ?1`).bind(id).first<Row>();
  return c.json(toCustomerBooking(row!, cancelled.addons, nowIn(c.env.STUDIO_TZ)));
});
