import type { Addon, Service } from '../../shared/types';

type Row = { id: string; category: string; name: string; description: string; price_pence: number; duration_min: number; art: string | null };
type AddonRow = { service_id: string; id: string; name: string; price_pence: number | null; extra_min: number; note: string | null };

const COLS = 'id, category, name, description, price_pence, duration_min, art';

// Loads services and attaches the add-ons each one offers (two queries, one round trip).
async function load(db: D1Database, serviceId?: string): Promise<Service[]> {
  const where = serviceId ? 'AND id = ?1' : '';
  const addonWhere = serviceId ? 'WHERE sa.service_id = ?1' : '';
  const bind = (s: D1PreparedStatement) => (serviceId ? s.bind(serviceId) : s);
  const [svc, add] = await db.batch([
    bind(db.prepare(`SELECT ${COLS} FROM services WHERE active = 1 ${where} ORDER BY sort`)),
    bind(db.prepare(`SELECT sa.service_id, a.id, a.name, a.price_pence, a.extra_min, a.note FROM service_addons sa JOIN addons a ON a.id = sa.addon_id ${addonWhere} ORDER BY a.sort`)),
  ]);
  const byService = new Map<string, Addon[]>();
  for (const a of add.results as AddonRow[]) {
    if (!byService.has(a.service_id)) byService.set(a.service_id, []);
    byService.get(a.service_id)!.push({ id: a.id, name: a.name, pricePence: a.price_pence, extraMin: a.extra_min, note: a.note });
  }
  return (svc.results as Row[]).map((r) => ({
    id: r.id, category: r.category, name: r.name, description: r.description,
    pricePence: r.price_pence, durationMin: r.duration_min, art: r.art, addons: byService.get(r.id) ?? [],
  }));
}

export const listServices = (db: D1Database) => load(db);
export const getService = async (db: D1Database, id: string) => (id ? (await load(db, id))[0] ?? null : null);
