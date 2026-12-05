-- "Join the waitlist" entries (POST /api/waitlist; read: npm run waitlist).
-- Like contact messages: only what the visitor typed, the page they came from
-- and when. No IP address, user agent or other request metadata.
CREATE TABLE waitlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Trimmed and lower-cased: one row per address, however often it joins.
  email TEXT NOT NULL,
  company TEXT,
  -- The invite code exactly as typed; the one that gave priority once it has.
  invite_code TEXT,
  -- 1 when a code matched WAITLIST_INVITE_CODES: the front of the queue.
  priority INTEGER NOT NULL DEFAULT 0 CHECK (priority IN (0, 1)),
  -- The site path the visitor joined from, e.g. / or /plans/.
  page TEXT,
  -- How many times the address joined (1 on the first).
  joins INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX waitlist_email ON waitlist (email);
CREATE INDEX waitlist_queue ON waitlist (priority, created_at);
