import { addDays, nowIn } from '../../shared/time';
import { loadBooking } from './bookings';
import { notify } from './notify';

// Runs every hour (see "triggers" in wrangler.jsonc). Between 10:00 and 20:00
// studio time, it sends a reminder for each confirmed appointment tomorrow.
//
// The UPDATE ... RETURNING marks bookings as reminded and returns them in one
// step, so even if two runs overlap, each reminder is sent only once.
// Bookings confirmed in the last 3 hours are skipped: they've just had a confirmation.
export async function sendReminders(env: Env, at = new Date()): Promise<number> {
  const { date, minutes } = nowIn(env.STUDIO_TZ, at);
  if (minutes < 10 * 60 || minutes >= 20 * 60) return 0;

  const { results } = await env.DB.prepare(
    `UPDATE bookings SET reminder_sent_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
     WHERE status = 'confirmed' AND date = ?1 AND reminder_sent_at IS NULL
       AND (decided_at IS NULL OR decided_at < strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-3 hours'))
     RETURNING id`
  ).bind(addDays(date, 1)).all<{ id: string }>();

  for (const { id } of results) {
    const b = await loadBooking(env.DB, id);
    if (b) await notify(env, b, 'reminder');
  }
  return results.length;
}
