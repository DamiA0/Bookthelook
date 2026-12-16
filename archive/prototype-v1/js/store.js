// Mock backend. Everything lives in this browser's localStorage so the demo
// works with no server. Swap these functions for API calls to go live.

import { SERVICES, ADDONS, HOURS, SLOT_STEP, BOOKING_WINDOW_DAYS, BRAND, serviceById } from './data.js';
import { ymd, parseYmd, addDays, today, uid, hash } from './util.js';
import { templates } from './notify.js';

const KEY = 'btl.db.v1';
const SKEY = 'btl.session.v1';
let db = null;
let memSession = null;
const listeners = new Set();

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function save() {
  if (!ls.set(KEY, JSON.stringify(db))) {
    // Storage full (usually big gallery uploads): drop the oldest upload and retry.
    if (db.uploads.length) { db.uploads.shift(); ls.set(KEY, JSON.stringify(db)); }
  }
  listeners.forEach((f) => f());
}

export function init() {
  try { db = JSON.parse(ls.get(KEY)); } catch { db = null; }
  if (!db || db.v !== 1) { db = seed(); save(); }
  runReminderJob();
}

export function resetDemo() { ls.del(KEY); ls.del(SKEY); memSession = null; db = seed(); save(); }

// ---------- Auth ----------
export function currentUser() {
  const id = ls.get(SKEY) ?? memSession;
  return db.users.find((u) => u.id === id) || null;
}
function setSession(id) { memSession = id; if (id) ls.set(SKEY, id); else ls.del(SKEY); listeners.forEach((f) => f()); }

export function signUp({ name, email, phone, password }) {
  email = email.trim().toLowerCase();
  if (db.users.some((u) => u.email === email)) throw new Error('An account with this email already exists. Try logging in.');
  const u = { id: uid('u_'), name: name.trim(), email, phone: phone.trim(), pass: hash(password), role: 'client', createdAt: Date.now() };
  db.users.push(u);
  save();
  setSession(u.id);
  return u;
}
export function logIn(email, password) {
  const u = db.users.find((x) => x.email === email.trim().toLowerCase());
  if (!u || u.pass !== hash(password)) throw new Error('That email and password combination is not right.');
  setSession(u.id);
  return u;
}
export function logOut() { setSession(null); }
export const userById = (id) => db.users.find((u) => u.id === id);

// ---------- Availability ----------
export const durationFor = (serviceId, addons = []) =>
  serviceById(serviceId).duration + addons.reduce((t, a) => t + (ADDONS[a]?.mins || 0), 0);

export const blockedInfo = (date) => db.blocked.find((b) => b.date === date);

function busy(date, exceptId) {
  return db.bookings.filter((b) => b.date === date && b.status === 'confirmed' && b.id !== exceptId).map((b) => [b.start, b.start + b.duration]);
}

export function slotsFor(date, duration, exceptId) {
  const d = parseYmd(date);
  const h = HOURS[d.getDay()];
  if (!h || blockedInfo(date)) return [];
  const t0 = today();
  if (d < t0 || d > addDays(t0, BOOKING_WINDOW_DAYS)) return [];
  const nowMins = new Date().getHours() * 60 + new Date().getMinutes();
  const sameDay = ymd(d) === ymd(t0);
  const taken = busy(date, exceptId);
  const out = [];
  for (let t = h.open; t + duration <= h.close; t += SLOT_STEP) {
    if (sameDay && t < nowMins + 120) continue;
    if (taken.some(([a, b]) => t < b && t + duration > a)) continue;
    out.push(t);
  }
  return out;
}

export function dayStatus(date, duration) {
  const d = parseYmd(date), t0 = today();
  if (d < t0) return { ok: false, why: 'Past date' };
  if (d > addDays(t0, BOOKING_WINDOW_DAYS)) return { ok: false, why: 'Not open for booking yet' };
  if (!HOURS[d.getDay()]) return { ok: false, why: 'Studio closed' };
  const bl = blockedInfo(date);
  if (bl) return { ok: false, why: bl.reason || 'Unavailable' };
  const n = slotsFor(date, duration).length;
  return n ? { ok: true, slots: n } : { ok: false, why: 'Fully booked' };
}

// ---------- Bookings ----------
export const allBookings = () => db.bookings.slice();
export const bookingsFor = (userId) => db.bookings.filter((b) => b.userId === userId);
export const bookingById = (id) => db.bookings.find((b) => b.id === id);

export function effectiveStatus(b) {
  if (b.status === 'confirmed') {
    const end = parseYmd(b.date); end.setMinutes(b.start + b.duration);
    if (end < new Date()) return 'completed';
  }
  return b.status;
}

function nextRef() {
  db.refSeq = (db.refSeq || 1040) + 1;
  return 'BTL-' + db.refSeq;
}

function log(b, text) { (b.history ||= []).push({ at: Date.now(), text }); }

export function createBooking(user, { serviceId, addons, date, start, notes }) {
  const duration = durationFor(serviceId, addons);
  if (!slotsFor(date, duration).includes(start)) throw new Error('Sorry, that time is no longer available. Please choose another slot.');
  if (db.bookings.some((b) => b.userId === user.id && b.date === date && b.start === start && ['pending', 'confirmed'].includes(b.status)))
    throw new Error('You already have a request for this time.');
  const b = { id: uid('b_'), ref: nextRef(), userId: user.id, serviceId, addons, date, start, duration, notes: notes.trim(), status: 'pending', createdAt: Date.now(), history: [] };
  log(b, 'Request submitted by client');
  db.bookings.push(b);
  send(user, templates.received(b, user), b, 'received');
  sendStudio(templates.studioNew(b, user), b, 'studio-new');
  save();
  return b;
}

export function conflictsFor(b) {
  return busy(b.date, b.id).some(([x, y]) => b.start < y && b.start + b.duration > x);
}

export function confirmBooking(id, note) {
  const b = bookingById(id);
  if (conflictsFor(b)) throw new Error('This time now overlaps another confirmed appointment. Decline it or message the client to reschedule.');
  b.status = 'confirmed'; b.decidedAt = Date.now(); b.ownerNote = note || '';
  log(b, 'Confirmed by studio' + (note ? ' with a note' : ''));
  const u = userById(b.userId);
  send(u, templates.confirmed(b, u, note), b, 'confirmed');
  runReminderJob(true);
  save();
}

export function declineBooking(id, note) {
  const b = bookingById(id);
  b.status = 'declined'; b.decidedAt = Date.now(); b.ownerNote = note || '';
  log(b, 'Declined by studio');
  const u = userById(b.userId);
  send(u, templates.declined(b, u, note), b, 'declined');
  save();
}

export function cancelBooking(id, { byOwner = false, note = '' } = {}) {
  const b = bookingById(id);
  b.status = 'cancelled'; b.cancelledAt = Date.now();
  log(b, byOwner ? 'Cancelled by studio' : 'Cancelled by client');
  const u = userById(b.userId);
  send(u, templates.cancelled(b, u, byOwner, note), b, 'cancelled');
  if (!byOwner) sendStudio(templates.studioCancelled(b, u), b, 'studio-cancelled');
  save();
}

export function messageClient(id, text) {
  const b = bookingById(id);
  const u = userById(b.userId);
  log(b, 'Studio sent a message');
  send(u, templates.custom(b, u, text), b, 'custom');
  save();
}

// Sends the day-before reminder (SMS + email) for confirmed appointments.
export function runReminderJob(silent) {
  const tomorrow = ymd(addDays(today(), 1));
  const now = new Date();
  let n = 0;
  for (const b of db.bookings) {
    if (b.status !== 'confirmed' || b.reminderSent) continue;
    const start = parseYmd(b.date); start.setMinutes(b.start);
    if (start < now) continue;
    if (b.date === tomorrow || b.date === ymd(today())) {
      const u = userById(b.userId);
      send(u, templates.reminder(b, u), b, 'reminder');
      b.reminderSent = Date.now();
      log(b, 'Day-before reminder sent');
      n++;
    }
  }
  if (n && !silent) save();
  return n;
}

export function sendReminderNow(id) {
  const b = bookingById(id);
  const u = userById(b.userId);
  send(u, templates.reminder(b, u), b, 'reminder');
  b.reminderSent = Date.now();
  log(b, 'Reminder sent manually');
  save();
}

// ---------- Availability management (owner) ----------
export const blockedDates = () => db.blocked.slice();
export function toggleBlocked(date, reason = 'Studio closed') {
  const i = db.blocked.findIndex((b) => b.date === date);
  if (i >= 0) db.blocked.splice(i, 1); else db.blocked.push({ date, reason });
  save();
}

// ---------- Gallery uploads (owner) ----------
export const uploads = () => db.uploads.slice();
export function addUpload(item) { db.uploads.push({ id: uid('up_'), ...item, at: Date.now() }); save(); }
export function removeUpload(id) { db.uploads = db.uploads.filter((u) => u.id !== id); save(); }

// ---------- Outbox ----------
export const messages = () => db.messages.slice().reverse();
export const unreadCount = () => db.messages.filter((m) => !m.read).length;
export function markAllRead() { db.messages.forEach((m) => (m.read = true)); save(); }

function send(user, t, b, kind) {
  const at = Date.now();
  if (t.email) db.messages.push({ id: uid('m_'), channel: 'email', to: user.email, toName: user.name, userId: user.id, subject: t.email.subject, html: t.email.html, kind, bookingId: b.id, at });
  if (t.sms) db.messages.push({ id: uid('m_'), channel: 'sms', to: user.phone, toName: user.name, userId: user.id, text: t.sms, kind, bookingId: b.id, at: at + 1 });
}
function sendStudio(t, b, kind) {
  db.messages.push({ id: uid('m_'), channel: 'email', to: BRAND.email, toName: 'Studio', userId: 'u_owner', subject: t.email.subject, html: t.email.html, kind, bookingId: b.id, at: Date.now() });
}

// ---------- Seed data ----------
function seed() {
  db = { v: 1, refSeq: 1040, users: [], bookings: [], messages: [], blocked: [], uploads: [] };
  const pw = hash('demo1234');
  const people = [
    ['u_owner', BRAND.owner + ' (Studio owner)', BRAND.email, BRAND.phone, 'owner'],
    ['u_amara', 'Amara Bello', 'amara@example.com', '+44 7700 900123', 'client'],
    ['u_tasha', 'Tasha Reid', 'tasha@example.com', '+44 7700 900456', 'client'],
    ['u_nia', 'Nia Mensah', 'nia@example.com', '+44 7700 900789', 'client'],
    ['u_keisha', 'Keisha Grant', 'keisha@example.com', '+44 7700 900321', 'client'],
    ['u_jade', 'Jade Okoro', 'jade@example.com', '+44 7700 900654', 'client'],
  ];
  db.users = people.map(([id, name, email, phone, role]) => ({ id, name, email, phone, role, pass: pw, createdAt: Date.now() }));

  // Upcoming open days.
  const open = [];
  const holidays = ['12-24', '12-25', '12-26', '12-31', '01-01'];
  for (let i = 1; open.length < 14; i++) {
    const d = addDays(today(), i);
    if (!HOURS[d.getDay()]) continue;
    if (holidays.includes(ymd(d).slice(5))) { db.blocked.push({ date: ymd(d), reason: 'Holiday closure' }); continue; }
    open.push(ymd(d));
  }
  const H = (d) => HOURS[parseYmd(d).getDay()].open;
  const mk = (userId, serviceId, date, start, status, addons = [], notes = '') => {
    const b = { id: uid('b_'), ref: nextRef(), userId, serviceId, addons, date, start, duration: durationFor(serviceId, addons), notes, status, createdAt: Date.now() - 86400000 * 2, history: [{ at: Date.now() - 86400000 * 2, text: 'Request submitted by client' }] };
    if (status !== 'pending') b.history.push({ at: Date.now() - 86400000, text: status === 'confirmed' ? 'Confirmed by studio' : 'Declined by studio' });
    db.bookings.push(b);
    return b;
  };

  // Amara: confirmed on the next open day, with emails already in the outbox.
  const a1 = mk('u_amara', 'knotless-medium', open[0], H(open[0]) + 60, 'confirmed', ['hair', 'beads'], 'Could we do them bum-length if there is time? Thank you!');
  const amara = db.users[1];
  send(amara, templates.received(a1, amara), a1, 'received');
  send(amara, templates.confirmed(a1, amara, 'Can’t wait to see you! Bum-length is fine; I have added extra time.'), a1, 'confirmed');

  // Two fully booked days, so the calendar shows them greyed out.
  const f1 = open[2];
  mk('u_tasha', 'knotless-small', f1, H(f1), 'confirmed');
  mk('u_nia', 'straight-backs', f1, H(f1) + 390, 'confirmed');
  mk('u_jade', 'wash-style', f1, H(f1) + 480, 'confirmed');
  const f2 = open[5];
  mk('u_keisha', 'senegalese', f2, H(f2), 'confirmed');
  mk('u_jade', 'stitch-braids', f2, H(f2) + 300, 'confirmed');
  mk('u_tasha', 'silk-press', f2, H(f2) + 420, 'confirmed');

  // Partly booked days.
  mk('u_nia', 'feed-in', open[1], H(open[1]) + 120, 'confirmed', ['design']);
  mk('u_keisha', 'retwist', open[3], H(open[3]) + 360, 'confirmed', ['scalp']);

  // Pending requests waiting for the owner.
  mk('u_tasha', 'boho-knotless', open[4], H(open[4]), 'pending', ['length'], 'First time trying boho, can you help me choose curl colour?');
  mk('u_jade', 'freestyle', open[6], H(open[6]) + 120, 'pending', ['beads', 'design'], 'Gold beads at the ends please.');
  mk('u_nia', 'faux-locs', open[7], H(open[7]), 'pending', ['colour'], '');
  mk('u_keisha', 'straight-backs', open[1], H(open[1]) + 60, 'pending', [], 'Running from work, may be 5 mins late.');

  // A past appointment for Amara.
  const past = ymd(addDays(today(), -21));
  const pb = { id: uid('b_'), ref: nextRef(), userId: 'u_amara', serviceId: 'stitch-braids', addons: [], date: past, start: 600, duration: 120, notes: '', status: 'confirmed', createdAt: Date.now() - 86400000 * 25, history: [] };
  db.bookings.push(pb);

  db.blocked.push({ date: open[9], reason: 'Studio closed (training day)' });
  return db;
}
