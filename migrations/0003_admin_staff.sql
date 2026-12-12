-- Admin panel, stage П1 (docs/plans/admin-production-plan.md § 1): the staff who may enter the panel, and the
-- panel's audit log. The email comes from the Cloudflare Access token; the role is read from here on every request.
CREATE TABLE admin_staff (
  id          TEXT PRIMARY KEY,
  -- lowercased; the Access token's email is lowercased before the lookup
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('owner', 'sales', 'editor')),
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at  TEXT NOT NULL,
  -- staff id of who added the row, or 'bootstrap' for the first owner (M2_ADMIN_OWNER_EMAIL)
  created_by  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- Events without a data change (login, logout, deny, export) and, from П2 on, every change with before/after.
-- No personal data in meta.
CREATE TABLE admin_audit (
  seq         INTEGER PRIMARY KEY AUTOINCREMENT,
  id          TEXT NOT NULL UNIQUE,
  at          TEXT NOT NULL,
  actor_kind  TEXT NOT NULL CHECK (actor_kind IN ('staff', 'agent', 'system')),
  actor_id    TEXT,
  action      TEXT NOT NULL,
  entity      TEXT NOT NULL,
  entity_id   TEXT,
  before      TEXT,
  after       TEXT,
  meta        TEXT
);
CREATE INDEX admin_audit_at ON admin_audit (at);
CREATE INDEX admin_audit_actor ON admin_audit (actor_id, at);
CREATE INDEX admin_audit_entity ON admin_audit (entity, at);
