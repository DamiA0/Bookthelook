-- Phase 5: daily count of AI help questions per visitor (by IP), to stay inside the free AI allowance.
-- ip = '*' holds the total for everyone that day.
CREATE TABLE help_usage (
  ip    TEXT NOT NULL,
  day   TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip, day)
);
