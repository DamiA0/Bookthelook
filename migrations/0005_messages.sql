-- Phase 4: every email and text the studio sends, kept as a record (the "outbox").
-- delivery: sent    = handed to the email service
--           demo    = shown in the on-site inbox only (texts always; emails when no email key is set)
--           limited = not emailed because a daily limit was reached (shown on-site instead)
--           failed  = the email service returned an error
CREATE TABLE messages (
  id         TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  channel    TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
  kind       TEXT NOT NULL CHECK (kind IN ('received', 'confirmed', 'declined', 'cancelled', 'reminder', 'custom')),
  to_addr    TEXT NOT NULL,
  subject    TEXT,
  body_text  TEXT NOT NULL,
  body_html  TEXT,
  delivery   TEXT NOT NULL CHECK (delivery IN ('sent', 'demo', 'limited', 'failed')),
  error      TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX messages_by_booking ON messages (booking_id, created_at);
CREATE INDEX messages_by_created ON messages (created_at);

-- Set when the day-before reminder goes out, so it is only sent once.
ALTER TABLE bookings ADD COLUMN reminder_sent_at TEXT;
