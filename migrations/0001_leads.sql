-- The landing pages' leads: The Bear's page (/ar/bear, /bear) and Kaleem's page (/ar/start, /en/start).
-- One row per visitor's form, saved as they go once a phone number is given, then updated by each later save.
-- Unfinished leads are kept with no time limit (the owner's word, 2026-12-13); the privacy note says so.
-- Never edit this file once it has run anywhere: add a new migration.

CREATE TABLE leads (
  id           TEXT PRIMARY KEY,                -- the browser's own random UUID: every later save updates this row
  created_at   TEXT NOT NULL,                   -- ISO 8601, UTC: the first save (the phone given)
  updated_at   TEXT NOT NULL,                   -- the last save
  page         TEXT NOT NULL CHECK (page IN ('bear', 'kaleem')),
  lang         TEXT NOT NULL CHECK (lang IN ('ar', 'en')),
  state        TEXT NOT NULL CHECK (state IN ('partial', 'sent', 'demo-made', 'demo-refused')),
  step         INTEGER NOT NULL,                -- the step the visitor reached
  name         TEXT,
  phone        TEXT NOT NULL,                   -- E.164 (+9647…), checked by libphonenumber
  contact_by   TEXT CHECK (contact_by IS NULL OR contact_by IN ('whatsapp', 'call')),
  city         TEXT,                            -- one of lead.ts CITIES
  answers      TEXT NOT NULL,                   -- JSON: the page's other answers, as lead.ts's known values
  tags         TEXT NOT NULL,                   -- JSON: ?src= and the UTM tags the link carried
  demo         TEXT,                            -- JSON: The Bear's test clinic, {made: id} or {refused: kind}
  ip_hash      TEXT NOT NULL,                   -- SHA-256 of the salt and the IP; the IP itself is never kept
  user_agent   TEXT,
  status       TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),  -- sales' own
  told         TEXT,                            -- the last message sales got: 'left', 'sent' or 'demo'
  told_at      TEXT,
  notify_error TEXT                             -- why telling sales failed (never a secret)
);
CREATE INDEX leads_updated ON leads (updated_at);
CREATE INDEX leads_state ON leads (state, updated_at);

-- Every new lead's first save, kept a day, for the rate limit per IP.
CREATE TABLE lead_attempts (
  ip_hash TEXT NOT NULL,
  at      TEXT NOT NULL
);
CREATE INDEX lead_attempts_ip_at ON lead_attempts (ip_hash, at);
