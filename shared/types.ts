// Data shapes shared by the API and the React app.

export type Service = {
  id: string;
  category: string;
  name: string;
  description: string;
  pricePence: number;
  durationMin: number;
  art: string | null;
};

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
  name: string;
  email: string;
  phone: string;
  notes?: string;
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
  pricePence: number;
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
};

export type BookingAction = 'confirm' | 'decline' | 'cancel';

/** Index 0 = Sunday. null = not working that day. */
export type WeeklyHours = ({ openMin: number; closeMin: number } | null)[];

export type Schedule = {
  hours: WeeklyHours;
  timeOff: { date: string; reason: string | null; bookings: number }[];
};
