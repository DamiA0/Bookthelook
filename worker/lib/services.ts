import type { Service } from '../../shared/types';

type Row = { id: string; category: string; name: string; description: string; price_pence: number; duration_min: number; art: string | null };

const toService = (r: Row): Service => ({
  id: r.id,
  category: r.category,
  name: r.name,
  description: r.description,
  pricePence: r.price_pence,
  durationMin: r.duration_min,
  art: r.art,
});

const COLS = 'id, category, name, description, price_pence, duration_min, art';

export async function listServices(db: D1Database): Promise<Service[]> {
  const { results } = await db.prepare(`SELECT ${COLS} FROM services WHERE active = 1 ORDER BY sort`).all<Row>();
  return results.map(toService);
}

export async function getService(db: D1Database, id: string): Promise<Service | null> {
  const row = await db.prepare(`SELECT ${COLS} FROM services WHERE id = ?1 AND active = 1`).bind(id).first<Row>();
  return row ? toService(row) : null;
}
