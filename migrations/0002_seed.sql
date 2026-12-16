-- Starter data: services, prices and the owner's default working week.

INSERT INTO services (id, category, name, description, price_pence, duration_min, art, sort) VALUES
  ('knotless-medium', 'braids', 'Knotless braids, medium', 'Feed-in method with no knot at the root, so they lie flat and feel light from day one. Mid-back length.', 15000, 300, 'knotless', 10),
  ('knotless-small', 'braids', 'Knotless braids, small', 'Finer parts for a fuller, longer-lasting look. Mid-back length.', 19000, 390, 'knotless-small', 20),
  ('box-braids', 'braids', 'Box braids', 'Classic square parts with a crisp finish and sealed ends.', 13000, 270, 'box', 30),
  ('boho-knotless', 'braids', 'Boho knotless', 'Knotless braids with human-hair curls left out through every section.', 18500, 360, 'boho', 40),
  ('straight-backs', 'cornrows', 'Straight-back cornrows', 'Eight to twelve neat cornrows straight back. Natural hair only.', 4500, 90, 'cornrows', 50),
  ('stitch-braids', 'cornrows', 'Stitch braids', 'Cornrows with visible horizontal stitches for a sharp, graphic look.', 7000, 120, 'stitch', 60),
  ('feed-in', 'cornrows', 'Feed-in cornrows', 'Hair is fed in gradually so each row starts slim and builds to a full braid.', 8500, 150, 'feedin', 70),
  ('freestyle', 'cornrows', 'Freestyle & tribal braids', 'Curved cornrow patterns at the front with braids left long at the back.', 11000, 210, 'freestyle', 80),
  ('senegalese', 'twists', 'Senegalese twists', 'Smooth two-strand rope twists with a soft sheen.', 14000, 300, 'senegalese', 90),
  ('passion', 'twists', 'Passion twists', 'Bohemian, springy twists with a soft, curly texture.', 15000, 300, 'passion', 100),
  ('retwist', 'locs', 'Loc retwist', 'Root maintenance for established locs, with palm rolling and a moisturising finish.', 6500, 120, 'locs', 110),
  ('faux-locs', 'locs', 'Faux locs', 'Lightweight wrapped locs with a natural, lived-in texture.', 17000, 360, 'fauxlocs', 120),
  ('silk-press', 'natural', 'Silk press', 'Deep cleanse, treatment and a flat-iron finish with movement and shine.', 7000, 120, 'silkpress', 130),
  ('wash-style', 'natural', 'Wash, treat & style', 'Cleanse, deep condition and a defined wash-and-go or twist-out.', 4500, 60, 'curls', 140);

-- Tue to Sat. Sunday (0) and Monday (1) off. The owner can change this in the admin area (phase 2).
INSERT INTO weekly_hours (weekday, open_min, close_min) VALUES
  (0, NULL, NULL),
  (1, NULL, NULL),
  (2, 540, 1080),
  (3, 540, 1080),
  (4, 600, 1140),
  (5, 540, 1080),
  (6, 480, 1020);

INSERT INTO time_off (date, reason) VALUES
  ('2026-12-24', 'Christmas break'),
  ('2026-12-25', 'Christmas break'),
  ('2026-12-26', 'Christmas break'),
  ('2026-12-31', 'New Year'),
  ('2027-01-01', 'New Year');
