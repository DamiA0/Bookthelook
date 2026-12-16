// Date and slot maths. Pure functions with no database or browser access,
// so they can be unit-tested and used by both the API and the React app.

export const SLOT_MIN = 30; // the day is divided into 30-minute blocks
export const BOOKING_WINDOW_DAYS = 60; // how far ahead people can book
export const MIN_NOTICE_MIN = 120; // earliest booking is 2 hours from now

export type Hours = { openMin: number; closeMin: number } | null;

const pad = (n: number) => String(n).padStart(2, '0');

export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
export const isMonth = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

/** Day of the week for a 'YYYY-MM-DD' date (0 = Sunday). */
export const weekday = (date: string) => new Date(date + 'T00:00:00Z').getUTCDay();

/** Adds days to a 'YYYY-MM-DD' date. */
export function addDays(date: string, n: number): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Every date in a 'YYYY-MM' month. */
export function daysInMonth(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`);
}

/** The current date and minute-of-day in a time zone, e.g. Europe/London. */
export function nowIn(timeZone: string, at = new Date()): { date: string; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(at)
      .map((p) => [p.type, p.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** The 30-minute blocks an appointment occupies, e.g. 600 for 90 min -> [600, 630, 660]. */
export function blocksFor(startMin: number, durationMin: number): number[] {
  const out: number[] = [];
  for (let t = startMin; t < startMin + durationMin; t += SLOT_MIN) out.push(t);
  return out;
}

/**
 * Start times that fit an appointment of `durationMin` into opening hours
 * without touching any block already taken.
 * `earliestMin` hides times that are too soon (used for today).
 */
export function freeStarts(hours: Hours, taken: Set<number>, durationMin: number, earliestMin = 0): number[] {
  if (!hours) return [];
  const out: number[] = [];
  for (let t = hours.openMin; t + durationMin <= hours.closeMin; t += SLOT_MIN) {
    if (t < earliestMin) continue;
    if (blocksFor(t, durationMin).some((b) => taken.has(b))) continue;
    out.push(t);
  }
  return out;
}

export const fmtTime = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

export function fmtDuration(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return [h ? `${h} hr${h > 1 ? 's' : ''}` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}

export const fmtPrice = (pence: number) => '£' + (pence % 100 ? (pence / 100).toFixed(2) : String(pence / 100));

/** Confirmed bookings can be cancelled online up to this long before they start. */
export const CANCEL_NOTICE_MIN = 48 * 60;

/** Minutes from `now` (a studio-time date and minute) until a booking starts. Negative if it has started. */
export function minutesUntil(date: string, startMin: number, now: { date: string; minutes: number }): number {
  const days = (Date.parse(date + 'T00:00:00Z') - Date.parse(now.date + 'T00:00:00Z')) / 86_400_000;
  return days * 1440 + startMin - now.minutes;
}

/** Whether a customer may cancel online: pending requests any time before they start, confirmed ones until 48 hours before. */
export function canCustomerCancel(status: string, minutesLeft: number): boolean {
  if (status === 'pending') return minutesLeft > 0;
  if (status === 'confirmed') return minutesLeft >= CANCEL_NOTICE_MIN;
  return false;
}
