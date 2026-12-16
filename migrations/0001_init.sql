-- Book the Look: initial schema.
-- Times are minutes from midnight in the studio's time zone (e.g. 600 = 10:00).
-- Dates are 'YYYY-MM-DD' strings in the studio's time zone.

CREATE TABLE services (
  id           TEXT PRIMARY KEY,
  category     TEXT NOT NULL,
  name         TEXT NOT NULL,
  description  TEXT NOT NULL,
  price_pence  INTEGER NOT NULL CHECK (price_pence >= 0),
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  art          TEXT,
  sort         INTEGER NOT NULL DEFAULT 0,
  active       INTEGER NOT NULL DEFAULT 1
);

-- The owner's normal working week. NULL open/close = not working that day.
CREATE TABLE weekly_hours (
  weekday   INTEGER PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6), -- 0 = Sunday
  open_min  INTEGER,
  close_min INTEGER,
  CHECK ((open_min IS NULL AND close_min IS NULL) OR (open_min < close_min))
);

-- One-off days the owner is unavailable (holidays, training, personal).
CREATE TABLE time_off (
  date   TEXT PRIMARY KEY,
  reason TEXT
);

CREATE TABLE bookings (
  id             TEXT PRIMARY KEY,
  ref            TEXT NOT NULL UNIQUE,
  service_id     TEXT NOT NULL REFERENCES services(id),
  date           TEXT NOT NULL,
  start_min      INTEGER NOT NULL,
  duration_min   INTEGER NOT NULL,
  price_pence    INTEGER NOT NULL,
  customer_name  TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  notes          TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled')),
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX bookings_by_date ON bookings(date);

-- Double-booking protection: each 30-minute block of a day can belong to
-- only one active booking. The PRIMARY KEY makes the database reject a
-- second booking that overlaps, even if two requests arrive at once.
CREATE TABLE booking_slots (
  date       TEXT NOT NULL,
  slot_min   INTEGER NOT NULL,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  PRIMARY KEY (date, slot_min)
);
CREATE INDEX booking_slots_by_booking ON booking_slots(booking_id);
