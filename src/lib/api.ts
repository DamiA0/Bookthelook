import type { ApiError, Booking, BookingRequest, DaySlots, MonthAvailability, Service } from '../../shared/types';

// Thin wrappers around fetch so pages get typed data and readable errors.
export class ApiFail extends Error {
  field?: string;
  status: number;
  constructor(status: number, body: Partial<ApiError>) {
    super(body.error || 'Something went wrong. Please try again.');
    this.status = status;
    this.field = body.field;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...init });
  } catch {
    throw new ApiFail(0, { error: "Can't reach the server. Check your connection and try again." });
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiFail(res.status, body);
  return body as T;
}

export const api = {
  services: () => call<Service[]>('/services'),
  month: (serviceId: string, month: string) => call<MonthAvailability>(`/availability?serviceId=${encodeURIComponent(serviceId)}&month=${month}`),
  day: (serviceId: string, date: string) => call<DaySlots>(`/availability/${date}?serviceId=${encodeURIComponent(serviceId)}`),
  book: (req: BookingRequest) => call<Booking>('/bookings', { method: 'POST', body: JSON.stringify(req) }),
  booking: (id: string) => call<Booking>(`/bookings/${encodeURIComponent(id)}`),
};
