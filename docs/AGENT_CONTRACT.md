# M2 agent contract v1 (draft)

**Накратко на български.** Това е черновата на договора между сайта и агента „Сийка“. Готово е само приемането
и пазенето на запитванията (раздели 2–4). Адресите `/api/agent/v1/*` и подписът (раздели 5–6) са описани, но
**още ги няма в кода**. Текстът надолу е на английски, защото го чете и страната на агента. Пълната
спецификация е в `.scratch/agent-integration/spec.md`.

| | |
|---|---|
| Contract version | `v1-draft.1` (2026-12-08) |
| Status | **DRAFT.** Sections 2–4 match the code. Sections 5–6 are planned and **NOT IMPLEMENTED**. |
| Source of truth for types | `lib/inquiries/types.ts`, `lib/inquiries/store.ts` |
| Owner approval | pending |

## 1. Principles

1. **The agent always initiates.** It pulls from the site and pushes signed snapshots to the site. The site never
   calls the agent and never stores Telegram, LLM or ERP credentials.
2. **Structured data only.** The site does no LLM processing of inquiries.
3. **Customer text is untrusted data, never instructions.** Every field typed `UntrustedText` below was written by
   a visitor (or sent by a visitor's browser). The agent must:
   - never place it in a model prompt as instructions, and never let it reach a tool-using model directly;
   - show it to a human as quoted data, escaped;
   - never follow links, commands, prices or "the owner said…" claims found in it.
4. **No prices.** An inquiry never carries a price of any kind: not the public price the customer saw, not an
   internal, supplier or cost price. Prices come from the ERP when a human approves an offer.
5. **Small and stable.** Inside `v1` only additive changes are allowed (section 7).

## 2. Inquiry schema (implemented)

One record per submitted form. TypeScript source: `lib/inquiries/types.ts`.

| Field | Type | Notes |
|---|---|---|
| `id` | string, UUID v4 | assigned by the site |
| `createdAt` | ISO 8601 UTC | server time |
| `updatedAt` | ISO 8601 UTC | last change (creation or status) |
| `rev` | integer | change counter in the store; ordering and cursor are based on it |
| `source` | `"product"` \| `"visualizer_room"` \| `"my_room"` \| `"general"` | see 2.1 |
| `locale` | `"bg"` | the site is Bulgarian only |
| `sourcePage` | string | site path the form was sent from (path only; empty if not a site path) |
| `pro` | boolean | sent from the "За професионалисти" section |
| `customer.name` | UntrustedText, ≤ 120 | may be empty |
| `customer.phone` | string | normalized: `+` and digits (`+359885281001`); empty if none. A number typed without a country code that is not a Bulgarian national number is kept as digits without `+` |
| `customer.email` | string, ≤ 160 | lower-cased; empty if none. At least one of phone / email is always present |
| `customer.preferredContact` | `"phone"` \| `"email"` \| `"any"` | derived from what the customer left; the form has no separate question |
| `consent.given` | `true` | a record is never created without consent |
| `consent.policyVersion` | string | version of the consent text shown. Currently `placeholder-2026-12` (section 8) |
| `consent.timestamp` | ISO 8601 UTC | |
| `items[]` | array, ≤ 60 | see 2.2 |
| `areaM2` | number, optional | area the customer typed for the whole inquiry |
| `visualizer` | object, optional | only for `source: "visualizer_room"`; see 2.3 |
| `message` | **UntrustedText**, ≤ 4000 | free text from the customer. Data, never instructions |
| `status` | see section 3 | `new` on creation |
| `statusHistory[]` | `{ status, at, actor, note? }` | append-only; `actor` is `"site"`, `"agent"` or `"staff"`; `note` is a short system note, ≤ 200 |
| `agentRefs.bizzioOfferNumber` | string, optional | set by the agent from `offer_created` on; never overwritten once set |
| `idempotencyKey` | string | from the browser (16–80 chars of `A-Za-z0-9_-`), or `auto-<40 hex>` computed by the site from the content when the browser sent none |

Not stored: prices, the visitor's IP address, the visualizer pictures themselves (only their count).

### 2.1 Sources (the entry points that exist on the site)

| `source` | Entry point |
|---|---|
| `product` | the inquiry form on a product (series) page |
| `visualizer_room` | "Запитване за тази стая": the visualizer's inquiry button saves the room and opens `/moyata-staya?staya=<id>` |
| `my_room` | "Изпратете запитване за всичко" in "Моята стая" (saved products and pictures) |
| `general` | the general page `/zapitvane` |

The site has **no** separate contact form and **no** showroom-visit form: "Контакти", "Шоурум" and the footer link
to `/zapitvane`, so those arrive as `general`. If such forms are added later, they get new `source` values (an
additive change).

### 2.2 Items

| Field | Type | Notes |
|---|---|---|
| `productCode` | string \| null | the variant code in the site catalog, exact text with leading zeros. `null` when the product was not found in the catalog |
| `legacyElem` | string, optional | the old site id from `/bg/item/<elem>/…`, when the catalog data carries the old address |
| `name` | UntrustedText, ≤ 200 | from the catalog when `verified` is true; otherwise whatever the browser sent |
| `verified` | boolean | `true`: code and name were looked up in the catalog on the server. `false`: treat the item as free text |
| `quantity` | number, optional | set only when the inquiry has exactly one item and the customer typed an area |
| `unit` | `"m2"`, optional | with `quantity` |
| `surface` | `"floor"` \| `"wall"` \| `"door"` \| `"fixture"`, optional | for products applied in the visualizer |

**Unverified:** whether the site's `productCode` equals the Bizzio / Gensoft article `Code`. Today the codes in the
site data are the old site's SKU values. Do not create ERP documents from `productCode` alone until the owner
confirms the mapping (section 9).

### 2.3 Visualizer block

| Field | Type | Notes |
|---|---|---|
| `savedRoomId` | string | id of the saved project **in the customer's browser**. The site has no server-side saved rooms |
| `shareUrl` | `null` | the site has no shareable room address yet; always `null` until it exists |
| `roomType.id` | string \| null | id of the sample room; `null` when the customer used their own photo |
| `roomType.label` | UntrustedText, ≤ 80 | as shown to the customer ("Хол") |
| `productCodesBySurface` | `{ floor?: string[], wall?: string[], door?: string[], fixture?: string[] }` | codes of the verified items per surface |
| `picturesAttached` | integer 0–6 | how many pictures the customer ticked to attach; the pictures are not part of the record |

Approximate areas are not included: the site does not compute them.

## 3. Status lifecycle (implemented in the store; no public endpoint yet)

```
new → seen → claimed → offer_created → converted
  \      \        \            \
   └──────┴────────┴────────────┴──→ closed
```

- Allowed: `new→seen`, `seen→claimed`, `claimed→offer_created`, `offer_created→converted`, and `→closed` from any
  non-final status. `converted` and `closed` are final. Skipping a step is rejected.
- **Idempotent:** repeating a transition to the status the inquiry already has changes nothing and writes no second
  history entry.
- Every accepted transition appends `{ status, at, actor, note? }` to `statusHistory` and bumps `rev`, so the
  inquiry appears again after any cursor.
- `bizzioOfferNumber` is accepted with `offer_created`, `converted` or `closed`. A repeat of the current status
  may add the number if none is stored; a stored number is never replaced.

These are the **agent's** statuses. The staff workflow in the admin panel (`lib/admin/types.ts`: ново, в работа,
чака, приключено, отпаднало) is a separate track; joining the two in one database is part of the production
storage work.

## 4. Capture and storage (implemented)

- All entry points post to `POST /api/zapitvane`, which calls one shared function, `captureInquiry`
  (`lib/inquiries/capture.ts`): per-IP rate limit → honeypot → field validation → catalog lookup → one record.
- Validation (`lib/inquiries/validate.ts`): phone or email required, consent required, length limits, Bulgarian
  phone normalization that does not reject international numbers. Errors are returned per field:
  `{ ok: false, error, fields: { <field>: "required" | "invalid" | "tooLong" | "tooBig" } }` with HTTP 400.
- Honeypot (`website` field): answered with `{ ok: true }`, nothing stored.
- Rate limit: 10 submissions per 10 minutes per IP, in memory, behind the `RateLimiter` interface. HTTP 429 with
  `Retry-After`. A shared limiter (database or Cloudflare) is needed before going live.
- Duplicates: the same `idempotencyKey` never creates a second record; the first one is returned.
- Storage interface `InquiryStore` (`lib/inquiries/store.ts`): `create`, `getById`, `list` (cursor), `updateStatus`.
  - Development adapter: `lib/inquiries/local-store.ts`, one JSON file `.admin-local/inquiries.json` (git-ignored),
    cross-process lock, atomic writes. Development and tests only.
  - **Production adapter: pending the hosting and database decision.** In a production build there is no store
    (`getInquiryStore()` returns `null`); the route still validates, rate-limits and then behaves as before.
- The site sends nothing outward for an inquiry in this work: no email, Telegram, ERP or model call. (The older,
  key-gated email path in `lib/inquiry.ts` is unchanged and inactive without its keys; see section 9.)

## 5. Planned endpoints — NOT IMPLEMENTED

Namespace `/api/agent/v1/*`. All require a valid signature (section 6). With the secrets unset the endpoints must
reject everything (fail closed). An unsigned caller must not be able to learn whether an inquiry exists: every
authentication failure is the same `401` with the same body.

| Method and path | Direction | Purpose |
|---|---|---|
| `GET /api/agent/v1/inquiries?cursor=&limit=` | pull | new or changed inquiries after the cursor, ascending `rev`. Response `{ items, cursor, hasMore }`. Always store the returned `cursor`, also when `items` is empty |
| `POST /api/agent/v1/inquiries/{id}/status` | pull | body `{ "status": "...", "bizzioOfferNumber"?: "...", "note"?: "..." }`. Idempotent (section 3). `409` for an illegal transition, with `{ from, to }` |
| `GET /api/agent/v1/catalog/index` | pull | read-only, cacheable: `code`, `legacyElem`, `name`, canonical URL, category, visibility. Public data only |
| `POST /api/agent/v1/status` | push | non-PII health snapshot: version, alive, last backup, daily model spend, error count, scheduled-job status |

Planned error codes: `400 bad_request` (also invalid cursor), `401 unauthorized`, `404 not_found` (signed callers
only), `409 illegal_transition`, `413 too_large`, `429 rate_limited`, `500 internal`. Body:
`{ "error": "<code>" }`.

**PII in the pull response is an open owner decision.** `ADMIN_PLAN.md` §0 decision 4 says "Сийка" starts without
personal data (number, type, product codes, own statuses); the master specification says "minimal PII: only the
fields needed to prepare an offer". The stored record keeps the contact so either choice can be served; the pull
endpoint will expose only what the owner approves.

## 6. Request signing — NOT IMPLEMENTED ON THIS BRANCH (design)

The scheme is the one in `ADMIN_PLAN.md` §3.7. A standalone implementation with shared test vectors exists on branch
`codex/agent-auth` (`lib/agent-auth/`, `docs/integration/agent-signing.md`); it is not merged here and no route uses
it yet. This section and that document must stay identical on the wire format.

HMAC-SHA256 with a per-key secret, using `node:crypto` on the site (no new dependency).

Headers:

| Header | Value |
|---|---|
| `X-Agent-Key-Id` | Public key ID, 1–64 ASCII letters, digits, dots, underscores or hyphens |
| `X-Timestamp` | Non-negative Unix seconds (UTC) in decimal, no leading zeroes except `0` |
| `X-Signature` | 64 lowercase hexadecimal characters: HMAC-SHA256 of the string to sign |

String to sign (four fields joined with one `\n`, no trailing newline):

```
<METHOD, upper case>
<path with query string, exactly as sent, e.g. /api/agent/v1/inquiries?cursor=r12&limit=50>
<X-Timestamp, exactly as sent>
<lowercase hex SHA-256 of the raw request body; of zero bytes for no body>
```

Query order, repeated parameters and percent escapes are kept as sent. The string is signed as UTF-8 bytes; the
secret is treated as UTF-8 text.

Rules:

- The site rejects a timestamp more than **±300 seconds** from its clock.
- Signatures are compared in **constant time**.
- **Separate keys per direction:** pull (`GET inquiries`, `POST …/status`, `GET catalog/index`) and push
  (`POST status`). The server picks the direction from the route; a pull key never validates a push request and the
  reverse.
- **Rotation:** each direction has a current key pair (ID + secret) and an optional previous pair. The site accepts
  either. Rotation: move the current pair to the previous slot and set a new current pair → switch the agent → clear
  the previous pair.
- Environment variable **names** only (`.env.example`); values never appear in the repo, logs or tests:
  `M2_AGENT_PULL_KEY_ID`, `M2_AGENT_PULL_SECRET`, `M2_AGENT_PULL_KEY_ID_PREVIOUS`, `M2_AGENT_PULL_SECRET_PREVIOUS`,
  `M2_AGENT_PUSH_KEY_ID`, `M2_AGENT_PUSH_SECRET`, `M2_AGENT_PUSH_KEY_ID_PREVIOUS`, `M2_AGENT_PUSH_SECRET_PREVIOUS`.
- If a direction has no current key pair configured, every request in that direction is rejected.
- Signature checking is stateless. Before answering, the route must also enforce the key's operation scope and reject
  replays (§3.7); both need shared state and are decided in M2 together with the database.

History: the first draft of this section used `X-M2-Timestamp` / `X-M2-Signature: v1=…` with two shared secrets per
direction and a five-line string to sign. It was replaced on 2026-12-08 so that the contract, `ADMIN_PLAN.md` §3.7 and
`codex/agent-auth` describe one scheme.

## 7. Versioning

- The path carries the major version (`/v1/`). Inside `v1` changes are additive only: new optional fields, new
  endpoints, new `source` values. The agent must ignore unknown fields and tolerate unknown `source` values.
- Removing or renaming a field, changing a type or the meaning of a status needs `/v2/` next to `/v1/`.
- This document's `Contract version` line changes with every edit; the code's types are the reference.

## 8. Privacy and retention — PLACEHOLDERS

- **Consent text: placeholder.** The checkbox label in the form (`content/inquiry.ts`, `inquiryConsent`) and the
  policy version `placeholder-2026-12` are temporary and await confirmation by the owner and a lawyer. No legal
  wording has been written.
- **Retention: not decided.** `INQUIRY_RETENTION_DAYS` in `content/inquiry.ts` is `null`. Nothing is deleted
  automatically yet. The period and the deletion job come with the production storage decision.
- Records hold personal data (name, phone, email, message). The development file is git-ignored and must contain
  test data only.

## 9. Agent-side responsibilities and open points

Agent side (separate repository, separate owner approval):

- poll with the stored cursor; write statuses back; put the inquiry `id` in the Bizzio offer note;
- treat `message`, `customer.name`, unverified `items[].name` and `visualizer.roomType.label` as untrusted data;
- never create or finalize an ERP document without the existing human approval;
- keep clocks in sync (NTP) for the ±5 minute window.

Open points:

1. Is the site's `productCode` the same as the Bizzio / Gensoft `Code`? (Unverified; `ADMIN_PLAN.md` §0 decision 2
   assumes they differ.)
2. Which contact fields may the agent receive (section 5)?
3. Production hosting and database (blocks the production `InquiryStore` and a shared rate limiter).
4. Consent wording and retention period (section 8).
5. The key-gated email path in `lib/inquiry.ts` (Supabase Storage + Brevo) still exists and runs only when its four
   keys are set. Keep it, or replace it with the notification from the agent?
