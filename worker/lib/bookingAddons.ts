import type { ChosenAddon } from '../../shared/types';

/** Add-ons for a set of bookings, grouped by booking id. */
export async function addonsFor(db: D1Database, bookingIds: string[]): Promise<Map<string, ChosenAddon[]>> {
  const out = new Map<string, ChosenAddon[]>();
  if (!bookingIds.length) return out;
  // D1 allows up to 100 bound values per query, so ask in chunks.
  for (let i = 0; i < bookingIds.length; i += 90) {
    const ids = bookingIds.slice(i, i + 90);
    const { results } = await db
      .prepare(`SELECT booking_id, addon_id, name, price_pence FROM booking_addons WHERE booking_id IN (${ids.map((_, k) => `?${k + 1}`).join(',')})`)
      .bind(...ids)
      .all<{ booking_id: string; addon_id: string; name: string; price_pence: number | null }>();
    for (const r of results) {
      if (!out.has(r.booking_id)) out.set(r.booking_id, []);
      out.get(r.booking_id)!.push({ id: r.addon_id, name: r.name, pricePence: r.price_pence });
    }
  }
  return out;
}

/** Parses "a,b,c" from a query string into a list of ids. */
export const parseIds = (s: string | undefined) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 20) : []);
