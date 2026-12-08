-- M2 Floorings: storage for inquiries, agent status, replay protection and rate limiting (Cloudflare D1).
-- Applied with `wrangler d1 migrations apply`. Plain SQLite; no triggers, no PRAGMA, no explicit transactions.
-- Code: lib/inquiries/d1-store.ts, lib/agent-status/d1-store.ts, lib/storage/d1-replay.ts, lib/storage/d1-rate-limit.ts.

-- One row per inquiry (lib/inquiries/types.ts). Inquiries are never deleted.
-- The columns are what the store filters, orders or changes; everything written once at creation (customer,
-- consent, items, message, visualizer, ...) is the JSON document in `payload`.
CREATE TABLE inquiries (
  id              TEXT PRIMARY KEY NOT NULL,
  -- customer-facing number, Z-2026-000123: issued in the same transaction as the row (inquiry_number_counters)
  number          TEXT NOT NULL UNIQUE,
  -- one key, one inquiry: a repeated submission returns the first row
  idempotency_key TEXT NOT NULL UNIQUE,
  -- change sequence for the agent cursor (inquiry_rev_counter); moves on creation and on status changes only
  rev             INTEGER NOT NULL UNIQUE,
  created_at      TEXT NOT NULL,
  -- YYYY-MM-DD in Europe/Sofia, for the admin date filter
  created_day     TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  source          TEXT NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('new', 'seen', 'claimed', 'offer_created', 'converted', 'closed')),
  -- JSON: { "bizzioOfferNumber"?: string }
  agent_refs      TEXT NOT NULL DEFAULT '{}',
  -- admin-only; changing it does not move rev or updated_at
  assignee_id     TEXT,
  payload         TEXT NOT NULL,
  -- token of the last write: lets the following statements of the same batch see whether that write happened
  last_write      TEXT NOT NULL
);

CREATE INDEX inquiries_created ON inquiries (created_at DESC, rev DESC);
CREATE INDEX inquiries_status_created ON inquiries (status, created_at DESC);
CREATE INDEX inquiries_source_created ON inquiries (source, created_at DESC);
CREATE INDEX inquiries_assignee_created ON inquiries (assignee_id, created_at DESC);
CREATE INDEX inquiries_day ON inquiries (created_day);

-- Status history: append-only, one row per change (who and when).
CREATE TABLE inquiry_status_history (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id TEXT NOT NULL REFERENCES inquiries (id),
  status     TEXT NOT NULL,
  at         TEXT NOT NULL,
  actor      TEXT NOT NULL,
  note       TEXT
);
CREATE INDEX inquiry_status_history_inquiry ON inquiry_status_history (inquiry_id, seq);

-- Assignee changes from the admin panel (audit): append-only.
CREATE TABLE inquiry_assignments (
  seq         INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id  TEXT NOT NULL REFERENCES inquiries (id),
  at          TEXT NOT NULL,
  assignee_id TEXT,
  actor       TEXT NOT NULL
);
CREATE INDEX inquiry_assignments_inquiry ON inquiry_assignments (inquiry_id, seq);

-- Internal staff notes: append-only, never sent to the agent or the customer.
CREATE TABLE inquiry_notes (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  id         TEXT NOT NULL UNIQUE,
  inquiry_id TEXT NOT NULL REFERENCES inquiries (id),
  at         TEXT NOT NULL,
  author_id  TEXT NOT NULL,
  text       TEXT NOT NULL
);
CREATE INDEX inquiry_notes_inquiry ON inquiry_notes (inquiry_id, seq);

-- Last issued sequence number per year (Europe/Sofia year), for Z-<year>-<seq>.
CREATE TABLE inquiry_number_counters (
  year     TEXT PRIMARY KEY NOT NULL,
  last_seq INTEGER NOT NULL
);

-- Last issued `rev` (single row).
CREATE TABLE inquiry_rev_counter (
  id       INTEGER PRIMARY KEY CHECK (id = 1),
  last_rev INTEGER NOT NULL
);

-- Agent status snapshots (lib/agent-status/types.ts): the latest one and a short history.
CREATE TABLE agent_status (
  seq         INTEGER PRIMARY KEY AUTOINCREMENT,
  received_at TEXT NOT NULL,
  key_id      TEXT NOT NULL,
  -- JSON: the whole snapshot
  snapshot    TEXT NOT NULL
);
CREATE INDEX agent_status_received ON agent_status (received_at);

-- Replay protection for signed agent requests: a signature is accepted once until it expires (Unix seconds).
CREATE TABLE agent_replay (
  key_id     TEXT NOT NULL,
  signature  TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (key_id, signature)
);
CREATE INDEX agent_replay_expires ON agent_replay (expires_at);

-- Fixed-window rate limit counters. `key` is "<scope>|<client key>"; times are Unix milliseconds.
CREATE TABLE rate_limits (
  key          TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX rate_limits_expires ON rate_limits (expires_at);
