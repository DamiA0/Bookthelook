-- Phase 2: admin decisions and login protection.

ALTER TABLE bookings ADD COLUMN owner_note TEXT NOT NULL DEFAULT '';
ALTER TABLE bookings ADD COLUMN decided_at TEXT;

-- Failed admin sign-ins per IP address, to slow down password guessing.
CREATE TABLE login_attempts (
  ip       TEXT PRIMARY KEY,
  failures INTEGER NOT NULL,
  first_at INTEGER NOT NULL -- unix seconds of the first failure in the window
);
