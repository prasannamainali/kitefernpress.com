-- One row per book per day (Hawaii time). Nothing about visitors is stored.
CREATE TABLE IF NOT EXISTS taps (
  book  TEXT    NOT NULL,
  day   TEXT    NOT NULL,  -- YYYY-MM-DD
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (book, day)
);
