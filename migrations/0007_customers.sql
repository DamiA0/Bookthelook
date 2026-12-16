-- Phase 6: customer accounts. Customers sign up to book and can cancel their own bookings.
CREATE TABLE customers (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,  -- stored lower-case
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL,
  password_hash TEXT NOT NULL,         -- pbkdf2$<iterations>$<salt>$<hash>, never the password
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Which account made the booking (older demo bookings have none).
ALTER TABLE bookings ADD COLUMN customer_id TEXT REFERENCES customers(id);
CREATE INDEX bookings_by_customer ON bookings (customer_id, date);

-- Who cancelled: the studio or the customer.
ALTER TABLE bookings ADD COLUMN cancelled_by TEXT CHECK (cancelled_by IN ('studio', 'customer'));
UPDATE bookings SET cancelled_by = 'studio' WHERE status = 'cancelled';
