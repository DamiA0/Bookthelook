-- Phase 3: optional add-ons for services.
-- price_pence NULL means "priced at your appointment".

CREATE TABLE addons (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  price_pence INTEGER CHECK (price_pence IS NULL OR price_pence >= 0),
  extra_min   INTEGER NOT NULL DEFAULT 0 CHECK (extra_min >= 0 AND extra_min % 30 = 0),
  note        TEXT,
  sort        INTEGER NOT NULL DEFAULT 0
);

-- Which add-ons each service offers.
CREATE TABLE service_addons (
  service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  addon_id   TEXT NOT NULL REFERENCES addons(id) ON DELETE CASCADE,
  PRIMARY KEY (service_id, addon_id)
);

-- Add-ons chosen for a booking. Name and price are copied at booking time,
-- so later price changes don't rewrite past bookings.
CREATE TABLE booking_addons (
  booking_id  TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  addon_id    TEXT NOT NULL,
  name        TEXT NOT NULL,
  price_pence INTEGER,
  extra_min   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (booking_id, addon_id)
);

-- bookings.price_pence is now the estimated total (service + priced add-ons).
-- This flag notes that some add-ons will be priced on the day.
ALTER TABLE bookings ADD COLUMN has_tbc INTEGER NOT NULL DEFAULT 0;

INSERT INTO addons (id, name, price_pence, extra_min, note, sort) VALUES
  ('hair',     'Braiding hair supplied',        2500, 0,  NULL, 10),
  ('length',   'Extra length (waist)',          2000, 60, NULL, 20),
  ('boho',     'Boho curls throughout',         3500, 30, NULL, 30),
  ('colour',   'Colour-blend hair (ombré)',     1500, 0,  NULL, 40),
  ('beads',    'Beads & gold cuffs',            NULL, 0,  'Depends on how many you choose', 50),
  ('design',   'Heart or zig-zag part design',  NULL, 0,  'Depends on the design', 60),
  ('takedown', 'Takedown of previous style',    NULL, 60, 'Quoted on the day, depending on the style', 70),
  ('wash',     'Wash & blow-dry',               2000, 30, NULL, 80),
  ('scalp',    'Scalp treatment',               1500, 0,  NULL, 90),
  ('trim',     'Split-end trim',                1000, 0,  NULL, 100);

INSERT INTO service_addons (service_id, addon_id) VALUES
  ('knotless-medium', 'hair'), ('knotless-medium', 'length'), ('knotless-medium', 'boho'), ('knotless-medium', 'beads'), ('knotless-medium', 'takedown'), ('knotless-medium', 'wash'),
  ('knotless-small', 'hair'), ('knotless-small', 'length'), ('knotless-small', 'boho'), ('knotless-small', 'beads'), ('knotless-small', 'takedown'), ('knotless-small', 'wash'),
  ('box-braids', 'hair'), ('box-braids', 'length'), ('box-braids', 'colour'), ('box-braids', 'beads'), ('box-braids', 'takedown'),
  ('boho-knotless', 'length'), ('boho-knotless', 'beads'), ('boho-knotless', 'takedown'), ('boho-knotless', 'wash'),
  ('straight-backs', 'design'), ('straight-backs', 'beads'), ('straight-backs', 'wash'), ('straight-backs', 'scalp'),
  ('stitch-braids', 'hair'), ('stitch-braids', 'design'), ('stitch-braids', 'beads'), ('stitch-braids', 'wash'),
  ('feed-in', 'hair'), ('feed-in', 'length'), ('feed-in', 'design'), ('feed-in', 'beads'),
  ('freestyle', 'hair'), ('freestyle', 'design'), ('freestyle', 'beads'), ('freestyle', 'boho'), ('freestyle', 'takedown'),
  ('senegalese', 'hair'), ('senegalese', 'length'), ('senegalese', 'beads'), ('senegalese', 'takedown'),
  ('passion', 'hair'), ('passion', 'length'), ('passion', 'takedown'),
  ('retwist', 'wash'), ('retwist', 'scalp'), ('retwist', 'beads'),
  ('faux-locs', 'hair'), ('faux-locs', 'length'), ('faux-locs', 'colour'), ('faux-locs', 'beads'), ('faux-locs', 'takedown'),
  ('silk-press', 'trim'), ('silk-press', 'scalp'),
  ('wash-style', 'trim'), ('wash-style', 'scalp');
