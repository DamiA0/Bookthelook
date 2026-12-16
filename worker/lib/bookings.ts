import type { AdminBooking } from '../../shared/types';
import { addonsFor } from './bookingAddons';

// One place that turns a bookings row into the full booking object
// (used by the dashboard, notifications and reminders).

export type Row = {
  id: string; ref: string; service_id: string; service_name: string; date: string; start_min: number; duration_min: number;
  price_pence: number; customer_name: string; customer_email: string; customer_phone: string; notes: string;
  status: AdminBooking['status']; has_tbc: number; owner_note: string; created_at: string; decided_at: string | null;
  cancelled_by: 'studio' | 'customer' | null; customer_id: string | null;
};

export const SELECT = `SELECT b.*, s.name AS service_name FROM bookings b JOIN services s ON s.id = b.service_id`;

export const toAdmin = (r: Row, addons: AdminBooking['addons'] = []): AdminBooking => ({
  id: r.id, ref: r.ref, serviceId: r.service_id, serviceName: r.service_name, date: r.date, startMin: r.start_min,
  durationMin: r.duration_min, pricePence: r.price_pence, hasTbc: !!r.has_tbc, addons, name: r.customer_name, email: r.customer_email,
  phone: r.customer_phone, notes: r.notes, status: r.status, ownerNote: r.owner_note, createdAt: r.created_at, decidedAt: r.decided_at,
  cancelledBy: r.cancelled_by, hasAccount: !!r.customer_id,
});

export async function loadBooking(db: D1Database, id: string): Promise<AdminBooking | null> {
  const row = await db.prepare(`${SELECT} WHERE b.id = ?1`).bind(id).first<Row>();
  return row ? toAdmin(row, (await addonsFor(db, [id])).get(id)) : null;
}
