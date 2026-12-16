import { Hono } from 'hono';
import { blocksFor, daysInMonth, isDate, isMonth } from '../../shared/time';
import type { Booking, BookingRequest, DaySlots, MonthAvailability } from '../../shared/types';
import { dayStatus, loadCtx, startsOn } from '../lib/availability';
import { getService, listServices } from '../lib/services';

// Routes anyone can use: browse services, check availability, request a booking.
export const publicRoutes = new Hono<{ Bindings: Env }>();

publicRoutes.get('/services', async (c) => {
  return c.json(await listServices(c.env.DB));
});

// The owner's weekly opening hours (shown in the footer). Index 0 = Sunday.
publicRoutes.get('/hours', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT open_min, close_min FROM weekly_hours ORDER BY weekday').all<{ open_min: number | null; close_min: number | null }>();
  return c.json(results.map((r) => (r.open_min == null || r.close_min == null ? null : { openMin: r.open_min, closeMin: r.close_min })));
});

// Calendar data: which dates in a month have room for this service.
publicRoutes.get('/availability', async (c) => {
  const { serviceId = '', month = '' } = c.req.query();
  if (!isMonth(month)) return c.json({ error: 'month must look like 2027-01' }, 400);
  const service = await getService(c.env.DB, serviceId);
  if (!service) return c.json({ error: 'Unknown service' }, 404);

  const days = daysInMonth(month);
  const ctx = await loadCtx(c.env.DB, days[0], days[days.length - 1], c.env.STUDIO_TZ);
  const body: MonthAvailability = { serviceId, month, days: days.map((d) => dayStatus(d, service.durationMin, ctx)) };
  return c.json(body);
});

// Time slots for one date.
publicRoutes.get('/availability/:date', async (c) => {
  const date = c.req.param('date');
  if (!isDate(date)) return c.json({ error: 'Invalid date' }, 400);
  const service = await getService(c.env.DB, c.req.query('serviceId') ?? '');
  if (!service) return c.json({ error: 'Unknown service' }, 404);

  const ctx = await loadCtx(c.env.DB, date, date, c.env.STUDIO_TZ);
  const body: DaySlots = { serviceId: service.id, date, slots: startsOn(date, service.durationMin, ctx) };
  return c.json(body);
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(b: Partial<BookingRequest>): { error: string; field: string } | null {
  if (typeof b.name !== 'string' || b.name.trim().length < 2 || b.name.length > 80) return { field: 'name', error: 'Please enter your name.' };
  if (typeof b.email !== 'string' || !EMAIL.test(b.email.trim()) || b.email.length > 120) return { field: 'email', error: 'Please enter a valid email address.' };
  const digits = typeof b.phone === 'string' ? b.phone.replace(/\D/g, '') : '';
  if (digits.length < 10 || digits.length > 15) return { field: 'phone', error: 'Please enter a valid mobile number.' };
  if (b.notes != null && (typeof b.notes !== 'string' || b.notes.length > 600)) return { field: 'notes', error: 'Message is too long (600 characters max).' };
  if (typeof b.date !== 'string' || !isDate(b.date)) return { field: 'date', error: 'Please choose a date.' };
  if (!Number.isInteger(b.startMin)) return { field: 'startMin', error: 'Please choose a time.' };
  return null;
}

// Short, readable booking reference like BTL-7KQ4M2 (no 0/O or 1/I to avoid mix-ups).
function makeRef() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return 'BTL-' + Array.from(bytes, (b) => abc[b % abc.length]).join('');
}

publicRoutes.post('/bookings', async (c) => {
  const body = await c.req.json<Partial<BookingRequest>>().catch(() => ({}) as Partial<BookingRequest>);
  const invalid = validate(body);
  if (invalid) return c.json(invalid, 400);
  const req = body as BookingRequest;

  const service = await getService(c.env.DB, req.serviceId);
  if (!service) return c.json({ error: 'Unknown service', field: 'serviceId' }, 400);

  // Friendly check first: is this time still offered?
  const ctx = await loadCtx(c.env.DB, req.date, req.date, c.env.STUDIO_TZ);
  if (!startsOn(req.date, service.durationMin, ctx).includes(req.startMin)) {
    return c.json({ error: 'Sorry, that time is no longer available. Please choose another.', field: 'startMin' }, 409);
  }

  const id = crypto.randomUUID();
  const ref = makeRef();
  const db = c.env.DB;
  const blocks = blocksFor(req.startMin, service.durationMin);

  // The real guarantee: the booking and all its 30-minute blocks are saved in
  // one all-or-nothing batch. If another request grabbed any of these blocks
  // a moment ago, the PRIMARY KEY on booking_slots rejects the whole batch.
  try {
    await db.batch([
      db.prepare(
        `INSERT INTO bookings (id, ref, service_id, date, start_min, duration_min, price_pence, customer_name, customer_email, customer_phone, notes)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`
      ).bind(id, ref, service.id, req.date, req.startMin, service.durationMin, service.pricePence, req.name.trim(), req.email.trim().toLowerCase(), req.phone.trim(), (req.notes ?? '').trim()),
      ...blocks.map((b) => db.prepare('INSERT INTO booking_slots (date, slot_min, booking_id) VALUES (?1, ?2, ?3)').bind(req.date, b, id)),
    ]);
  } catch (err) {
    if (String(err).includes('UNIQUE constraint failed')) {
      return c.json({ error: 'Sorry, someone just booked that time. Please choose another.', field: 'startMin' }, 409);
    }
    throw err;
  }

  const booking: Booking = {
    id, ref, serviceId: service.id, serviceName: service.name, date: req.date, startMin: req.startMin,
    durationMin: service.durationMin, pricePence: service.pricePence, name: req.name.trim(), status: 'pending',
  };
  return c.json(booking, 201);
});

// Confirmation page data. The id is a random UUID, so it can't be guessed;
// contact details are left out on purpose.
publicRoutes.get('/bookings/:id', async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT b.id, b.ref, b.service_id, s.name AS service_name, b.date, b.start_min, b.duration_min, b.price_pence, b.customer_name, b.status
     FROM bookings b JOIN services s ON s.id = b.service_id WHERE b.id = ?1`
  ).bind(c.req.param('id')).first<Record<string, never>>();
  if (!row) return c.json({ error: 'Booking not found' }, 404);
  const booking: Booking = {
    id: row.id, ref: row.ref, serviceId: row.service_id, serviceName: row.service_name, date: row.date, startMin: row.start_min,
    durationMin: row.duration_min, pricePence: row.price_pence, name: row.customer_name, status: row.status,
  };
  return c.json(booking);
});
