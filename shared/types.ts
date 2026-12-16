// Data shapes shared by the API and the React app.

export type Addon = {
  id: string;
  name: string;
  pricePence: number | null; // null = priced at the appointment
  extraMin: number; // extra time it adds to the appointment
  note: string | null;
};

export type Service = {
  id: string;
  category: string;
  name: string;
  description: string;
  pricePence: number;
  durationMin: number;
  art: string | null;
  addons: Addon[];
};

/** An add-on as saved on a booking (name and price copied at booking time). */
export type ChosenAddon = { id: string; name: string; pricePence: number | null };

export type DayStatus =
  | { date: string; available: true; freeSlots: number }
  | { date: string; available: false; reason: UnavailableReason };

export type UnavailableReason = 'past' | 'not-open-yet' | 'day-off' | 'time-off' | 'fully-booked';

export type MonthAvailability = { serviceId: string; month: string; days: DayStatus[] };
export type DaySlots = { serviceId: string; date: string; slots: number[] };

export type BookingRequest = {
  serviceId: string;
  date: string;
  startMin: number;
  addonIds?: string[];
  notes?: string; // name, email and phone come from the signed-in account
};

export type BookingStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled';

export type Booking = {
  id: string;
  ref: string;
  serviceId: string;
  serviceName: string;
  date: string;
  startMin: number;
  durationMin: number;
  pricePence: number; // estimated total: service + add-ons with a set price
  hasTbc: boolean; // true if some add-ons are priced at the appointment
  addons: ChosenAddon[];
  name: string;
  status: BookingStatus;
};

export type ApiError = { error: string; field?: string };

// ---- Admin ----
export type AdminBooking = Booking & {
  email: string;
  phone: string;
  notes: string;
  ownerNote: string;
  createdAt: string;
  decidedAt: string | null;
  cancelledBy: 'studio' | 'customer' | null;
  hasAccount: boolean;
};

export type BookingAction = 'confirm' | 'decline' | 'cancel';

// ---- Messages (emails and texts) ----
export type Channel = 'email' | 'sms';
export type MessageKind = 'received' | 'confirmed' | 'declined' | 'cancelled' | 'reminder' | 'custom';
export type Delivery = 'sent' | 'demo' | 'limited' | 'failed';

export type Message = {
  id: string;
  bookingId: string;
  channel: Channel;
  kind: MessageKind;
  to: string;
  subject: string | null;
  text: string;
  html: string | null;
  delivery: Delivery;
  createdAt: string;
};

/** Outbox row for the dashboard (no HTML body, plus who it was for). */
export type OutboxMessage = Omit<Message, 'html'> & { ref: string; customerName: string };

export type CustomMessage = { channels: Channel[]; subject?: string; body: string };

/** Index 0 = Sunday. null = not working that day. */
export type WeeklyHours = ({ openMin: number; closeMin: number } | null)[];

export type Schedule = {
  hours: WeeklyHours;
  timeOff: { date: string; reason: string | null; bookings: number }[];
};

// ---- Customer accounts ----
export type Customer = { id: string; email: string; name: string; phone: string };

/** A booking as its customer sees it in "My bookings". */
export type CustomerBooking = Booking & {
  cancelledBy: 'studio' | 'customer' | null;
  /** True if the customer can still cancel it online. */
  cancellable: boolean;
};
