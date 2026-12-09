-- Email per inquiry (lib/mail/): one row per inquiry and kind ("staff" | "customer"), so each email is sent at most
-- once. The daily limits for customer copies are counted from these rows (lib/mail/dispatch.ts), not in memory.
CREATE TABLE mail_log (
  seq           INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id    TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('staff', 'customer')),
  -- Europe/Sofia day of the claim, YYYY-MM-DD: the window of the daily limits
  day           TEXT NOT NULL,
  -- SHA-256 of the lowercased intended address: counts copies per address without storing it twice
  recipient_key TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  reason        TEXT,
  -- where the email actually went (in test mode: the allow-listed staff address)
  sent_to       TEXT,
  subject       TEXT,
  provider      TEXT,
  provider_id   TEXT,
  error         TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  UNIQUE (inquiry_id, kind)
);
CREATE INDEX mail_log_limits ON mail_log (kind, day, recipient_key);
