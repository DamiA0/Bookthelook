import { BOOKING_WINDOW_DAYS, MIN_NOTICE_MIN, addDays, freeStarts, nowIn, weekday, type Hours } from '../../shared/time';
import type { DayStatus } from '../../shared/types';

// Everything needed to work out availability for a range of dates,
// loaded with three small queries.
export type Ctx = {
  hours: Map<number, Hours>; // weekday -> opening hours (null = day off)
  timeOff: Map<string, string | null>; // date -> reason
  taken: Map<string, Set<number>>; // date -> 30-minute blocks already booked
  now: { date: string; minutes: number };
};

export async function loadCtx(db: D1Database, from: string, to: string, tz: string): Promise<Ctx> {
  const [hoursRes, offRes, takenRes] = await db.batch([
    db.prepare('SELECT weekday, open_min, close_min FROM weekly_hours'),
    db.prepare('SELECT date, reason FROM time_off WHERE date BETWEEN ?1 AND ?2').bind(from, to),
    db.prepare('SELECT date, slot_min FROM booking_slots WHERE date BETWEEN ?1 AND ?2').bind(from, to),
  ]);

  const hours = new Map<number, Hours>();
  for (const r of hoursRes.results as { weekday: number; open_min: number | null; close_min: number | null }[]) {
    hours.set(r.weekday, r.open_min == null || r.close_min == null ? null : { openMin: r.open_min, closeMin: r.close_min });
  }
  const timeOff = new Map((offRes.results as { date: string; reason: string | null }[]).map((r) => [r.date, r.reason]));
  const taken = new Map<string, Set<number>>();
  for (const r of takenRes.results as { date: string; slot_min: number }[]) {
    if (!taken.has(r.date)) taken.set(r.date, new Set());
    taken.get(r.date)!.add(r.slot_min);
  }
  return { hours, timeOff, taken, now: nowIn(tz) };
}

/** Free start times on one date for an appointment of `durationMin`. */
export function startsOn(date: string, durationMin: number, ctx: Ctx): number[] {
  if (date < ctx.now.date || date > addDays(ctx.now.date, BOOKING_WINDOW_DAYS)) return [];
  if (ctx.timeOff.has(date)) return [];
  const earliest = date === ctx.now.date ? ctx.now.minutes + MIN_NOTICE_MIN : 0;
  return freeStarts(ctx.hours.get(weekday(date)) ?? null, ctx.taken.get(date) ?? new Set(), durationMin, earliest);
}

/** Whether a date can be booked, and if not, why (shown greyed out on the calendar). */
export function dayStatus(date: string, durationMin: number, ctx: Ctx): DayStatus {
  if (date < ctx.now.date) return { date, available: false, reason: 'past' };
  if (date > addDays(ctx.now.date, BOOKING_WINDOW_DAYS)) return { date, available: false, reason: 'not-open-yet' };
  if (!ctx.hours.get(weekday(date))) return { date, available: false, reason: 'day-off' };
  if (ctx.timeOff.has(date)) return { date, available: false, reason: 'time-off' };
  const n = startsOn(date, durationMin, ctx).length;
  return n ? { date, available: true, freeSlots: n } : { date, available: false, reason: 'fully-booked' };
}
