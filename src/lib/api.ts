import type { AdminBooking, ApiError, Booking, Customer, CustomerBooking, BookingAction, BookingRequest, CustomMessage, DaySlots, Message, MonthAvailability, OutboxMessage, Schedule, Service, WeeklyHours } from '../../shared/types';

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
  hours: () => call<WeeklyHours>('/hours'),
  month: (serviceId: string, month: string, addons: string[] = []) =>
    call<MonthAvailability>(`/availability?serviceId=${encodeURIComponent(serviceId)}&month=${month}&addons=${addons.join(',')}`),
  day: (serviceId: string, date: string, addons: string[] = []) =>
    call<DaySlots>(`/availability/${date}?serviceId=${encodeURIComponent(serviceId)}&addons=${addons.join(',')}`),
  book: (req: BookingRequest) => call<Booking>('/bookings', { method: 'POST', body: JSON.stringify(req) }),
  booking: (id: string) => call<Booking>(`/bookings/${encodeURIComponent(id)}`),
  help: (question: string, history: { role: 'user' | 'assistant'; content: string }[]) =>
    call<{ answer: string }>('/help', { method: 'POST', body: JSON.stringify({ question, history }) }),
  messages: (id: string) => call<Message[]>(`/bookings/${encodeURIComponent(id)}/messages`),
};

const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export type SignupForm = { name: string; email: string; phone: string; password: string };

export const accountApi = {
  me: () => call<{ customer: Customer | null }>('/account/me'),
  signup: (f: SignupForm) => call<Customer>('/account/signup', send('POST', f)),
  login: (email: string, password: string) => call<Customer>('/account/login', send('POST', { email, password })),
  logout: () => call<{ ok: true }>('/account/logout', send('POST')),
  bookings: () => call<CustomerBooking[]>('/account/bookings'),
  cancel: (id: string) => call<CustomerBooking>(`/account/bookings/${encodeURIComponent(id)}/cancel`, send('POST')),
};

export const adminApi = {
  me: () => call<{ admin: boolean }>('/admin/me'),
  login: (email: string, password: string) => call<{ ok: true }>('/admin/login', send('POST', { email, password })),
  logout: () => call<{ ok: true }>('/admin/logout', send('POST', {})),
  bookings: () => call<AdminBooking[]>('/admin/bookings'),
  act: (id: string, action: BookingAction, note: string) => call<AdminBooking>(`/admin/bookings/${id}/${action}`, send('POST', { note })),
  message: (id: string, m: CustomMessage) => call<Message[]>(`/admin/bookings/${id}/message`, send('POST', m)),
  outbox: () => call<OutboxMessage[]>('/admin/messages'),
  messageBody: (id: string) => call<{ html: string | null; text: string }>(`/admin/messages/${id}`),
  schedule: () => call<Schedule>('/admin/schedule'),
  saveHours: (hours: WeeklyHours) => call<Schedule>('/admin/hours', send('PUT', { hours })),
  addTimeOff: (date: string, reason: string) => call<Schedule>('/admin/time-off', send('POST', { date, reason })),
  removeTimeOff: (date: string) => call<Schedule>(`/admin/time-off/${date}`, send('DELETE')),
};
