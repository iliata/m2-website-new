# M2 agent contract v1

**Накратко на български.** Това е договорът между сайта и агента „Сийка“. Готови са: приемането и пазенето на
запитванията (раздели 2–4), двата подписани адреса за теглене и за смяна на статус (раздел 5) и подписването
(раздел 6). Индексът на каталога е готов (раздел 5.7, добавен във v1.4); изпращането на състояние от агента е готово (раздел 5.5, M4). В продукция адресите
проверяват подписа, но нямат хранилище, докато не се реши къде е базата. Текстът надолу е на английски, защото го чете
и страната на агента. Пълната спецификация е в `.scratch/agent-integration/spec.md`.

| | |
|---|---|
| Contract version | `v1.0` (2026-12-08) for sections 2–6, with the status push added in `v1.1` (2026-12-08, additive) and the customer-facing inquiry `number` plus the `callback` source value added in `v1.2` (2026-12-08, additive), and the call-back `preferredTime`, the `project` source value and `items[].room` added in `v1.3` (2026-12-08, additive), and the signed catalog index added in `v1.4` (2026-12-08, additive; section 5.7), and the note on Cloudflare Access in front of the site added in `v1.5` (2026-12-08, additive; section 6.1), and the `sample_check` source value with the optional `visitDate` added in `v1.6` (2026-12-09, additive; sections 2, 2.1, 5.3) |
| Status | Sections 2–6 match the code. Production storage is pending (section 5.6) |
| Latest minor version | `v1.8` (2026-12-13, additive). New `source` value `door_config` and the optional `items[].doorConfig` object, described in section 5.9. `v1.7` (2026-12-10): product lookup, permanent product links and optional public VAT-inclusive price, section 5.8. |
| Source of truth for types | `lib/inquiries/types.ts`, `lib/inquiries/store.ts`, `lib/inquiries/agent-view.ts`, `lib/inquiries/agent-http.ts`; for the catalog index `lib/catalog/agent-index.ts` |
| Owner approval | contact fields for the agent: approved 2026-12-08 (section 5.3). Privacy wording: pending legal review (section 8) |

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
| `number` | string, `Z-<year>-<6+ digits>` | the customer-facing inquiry number, e.g. `Z-2026-000123`. Issued by the store on creation, unique, sequential per year (year in Europe/Sofia time), never changes. Shown to the customer on the form's success state. It is a reference only: not a secret and not a credential. Added in `v1.2` |
| `createdAt` | ISO 8601 UTC | server time |
| `updatedAt` | ISO 8601 UTC | last change (creation or status) |
| `rev` | integer | change counter in the store; ordering and cursor are based on it |
| `source` | `"product"` \| `"visualizer_room"` \| `"my_room"` \| `"general"` \| `"callback"` \| `"project"` \| `"sample_check"` | see 2.1. `callback` added in `v1.2`, `project` in `v1.3`, `sample_check` in `v1.6` |
| `locale` | `"bg"` | the site is Bulgarian only |
| `sourcePage` | string | site path the form was sent from (path only; empty if not a site path) |
| `pro` | boolean | sent from the "За професионалисти" section |
| `customer.name` | UntrustedText, ≤ 120 | may be empty |
| `customer.phone` | string | normalized: `+` and digits (`+359885281001`); empty if none. A number typed without a country code that is not a Bulgarian national number is kept as digits without `+` |
| `customer.email` | string, ≤ 160 | lower-cased; empty if none. At least one of phone / email is always present. Always empty for `source: "callback"` (that form asks for a name and a phone only) |
| `customer.preferredContact` | `"phone"` \| `"email"` \| `"any"` | derived from what the customer left; the form has no separate question |
| `consent.given` | `true` | a record is never created without consent |
| `consent.policyVersion` | string | version of the consent text shown. Currently `placeholder-2026-12` (section 8) |
| `consent.timestamp` | ISO 8601 UTC | |
| `items[]` | array, ≤ 60 | see 2.2 |
| `areaM2` | number, optional | area the customer typed for the whole inquiry |
| `visualizer` | object, optional | only for `source: "visualizer_room"`; see 2.3 |
| `visitDate` | string `YYYY-MM-DD`, optional | only for `source: "sample_check"`: the day the customer plans to visit the showroom (Europe/Sofia), from the day of sending up to one year ahead. Absent = no day given. A wish, not an appointment. Added in `v1.6` |
| `preferredTime` | `"morning"` \| `"afternoon"` \| `"evening"`, optional | only for `source: "callback"`: when the customer prefers to be called. Absent = no preference. Returned to the agent since `v1.3` (section 5.3). The three windows are provisional until the owner confirms the opening hours: `morning` = before 12:00, `afternoon` = 12:00–17:00, `evening` = after 17:00 (Europe/Sofia). It is a wish, not an appointment |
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
| `my_room` | "Изпратете запитване за всичко" in "Моята стая" (saved products and pictures). The site no longer sends it since `v1.3` ("Моята стая" became "Моят проект", see `project`); it stays valid for older records |
| `general` | the general page `/zapitvane` |
| `callback` | "Обадете ми се": a short call-back request on "Контакти" and next to the inquiry form on a product page. Name and phone are required; `customer.email` and `message` are always empty; `items[]` holds at most one item (the product whose page it was sent from) or none; `customer.preferredContact` is `"phone"`. Added in `v1.2` |
| `project` | "Изпратете като едно запитване" in "Моят проект" (`/moyata-staya`): every product of the visitor's project in one inquiry, each with the room the visitor put it in (`items[].room`). Materials from attached visualizer pictures may follow without a room. No quantities. Added in `v1.3` |
| `sample_check` | "Проверете мостра преди посещение" on a product page and in "Моят проект": the customer asks whether these products are on display in the showroom, optionally with the day they plan to come (`visitDate`). At least one item; no quantities and no rooms. The site never tells the customer that a sample is on display: a person checks and confirms. Added in `v1.6` |

The site has **no** separate contact form and **no** showroom-visit booking form (`sample_check` asks about samples, it books nothing): "Контакти", "Шоурум" and the footer link
to `/zapitvane`, so those arrive as `general` (the call-back request on "Контакти" arrives as `callback`). If such forms are added later, they get new `source` values (an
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
| `room` | `"spalnya"` \| `"banya"` \| `"kabinet"` \| `"hol"` \| `"kuhnya"` \| `"koridor"` \| `"terasa"`, optional | only for `source: "project"`: the room the customer put the product in (the site's room ids: bedroom, bathroom, study, living room, kitchen, hallway, terrace). Absent = the customer chose no room. The same product appears once per room. New room ids may be added later; tolerate unknown values. Added in `v1.3` |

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

## 3. Status lifecycle (implemented; endpoint in section 5.2)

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

## 5. Endpoints

Namespace `/api/agent/v1/*`. The agent always initiates. Every request must carry a valid signature (section 6):
the inquiry endpoints and the catalog index take a **pull** key, the status push takes a **push** key. Responses are JSON with `Cache-Control: no-store`; the one exception is a successful catalog index response, which carries an `ETag` (section 5.7).

| Method and path | Status | Purpose |
|---|---|---|
| `GET /api/agent/v1/inquiries?cursor=&limit=` | **implemented (v1)** | new or changed inquiries after the cursor |
| `POST /api/agent/v1/inquiries/{id}/status` | **implemented (v1)** | move an inquiry to the next status |
| `GET /api/agent/v1/catalog/index?limit=&cursor=` | **implemented (v1.4, M3)** | read-only product identity index (section 5.7) |
| `POST /api/agent/v1/status` | **implemented (v1, M4)** | non-PII health snapshot, signed with a **push** key (section 5.5) |

Code: `lib/inquiries/agent-http.ts` (request handling), `lib/inquiries/agent-view.ts` (what the agent sees),
`lib/agent-auth/` (signature and replay protection), wired in `proxy.ts`. Contract tests:
`lib/inquiries/agent-http.test.ts`; live check against a local site: `scripts/check-agent-api.ts`.

### 5.1 List inquiries

`GET /api/agent/v1/inquiries?cursor=<cursor>&limit=<1–200>`

- Both parameters are optional. No `cursor` (or an empty one) starts from the beginning. `limit` defaults to 50.
  Any other parameter, a repeated parameter, a malformed cursor or an out-of-range limit is `400 bad_request`.
- No request body. A `GET` that announces a body is rejected.
- Order is ascending `rev` (the store's change counter), which is stable: an inquiry appears once per change. A
  changed inquiry comes again after any older cursor, with its new `rev`.
- Response `200`:

```json
{ "items": [ <inquiry>, … ], "cursor": "r42", "hasMore": false }
```

- **Always store the returned `cursor`, also when `items` is empty.** Pass it unchanged on the next pull. Treat it as
  an opaque string.
- Paging: repeat with the returned cursor while `hasMore` is `true`. Every record is returned exactly once per change.

### 5.2 Update a status

`POST /api/agent/v1/inquiries/{id}/status` with a JSON body of at most 4096 bytes:

```json
{ "status": "offer_created", "bizzioOfferNumber": "OF-000123", "note": "optional, ≤ 200 chars" }
```

| Field | Rules |
|---|---|
| `status` | required; one of `seen`, `claimed`, `offer_created`, `converted`, `closed` (section 3) |
| `bizzioOfferNumber` | optional; only with `offer_created`, `converted` or `closed`; 1–64 characters of `A-Za-z0-9 ./_#-`, starting with a letter or digit. Once stored it is never replaced |
| `note` | optional short system note, ≤ 200 characters. Do not put customer text in it |

- No query string.
- Response `200`: `{ "changed": true|false, "inquiry": <inquiry> }` with the current state.
- **Idempotent:** asking for the status the inquiry already has returns `200` with `"changed": false` and writes
  nothing. A retry must be **signed again** (new timestamp); resending the same signed bytes is a replay (section 6).
- An illegal transition is `409` with `{ "error": "illegal_transition", "from": "<current>", "to": "<requested>" }`.
- Every accepted change appends `{ status, at, actor: "agent", note? }` to `statusHistory`; `at` is the site's clock.

### 5.3 The inquiry as the agent sees it

Only what is needed to prepare an offer. The fields are listed one by one in `lib/inquiries/agent-view.ts`, so a
new field in the stored record does not reach the agent by accident.

| Field | Type | Notes |
|---|---|---|
| `id`, `rev`, `createdAt`, `updatedAt` | | as in section 2 |
| `number` | string | the customer-facing inquiry number (`Z-2026-000123`), as in section 2. The customer quotes it by phone; use it in messages to the customer instead of the UUID. Added in `v1.2`; requests still address an inquiry by `id` |
| `source`, `sourcePage`, `pro` | | as in section 2 |
| `status`, `statusHistory[]`, `agentRefs` | | as in sections 2–3 |
| `customer.untrustedName` | **UntrustedText** | the name the customer typed |
| `customer.phone`, `customer.email`, `customer.preferredContact` | | normalized contact; needed to deliver the offer |
| `items[].productCode`, `legacyElem?`, `verified`, `quantity?`, `unit?`, `surface?`, `room?` | | as in section 2.2. `room` added in `v1.3` |
| `preferredTime` | `"morning"` \| `"afternoon"` \| `"evening"`, optional | only for `source: "callback"`, as in section 2. Absent = no preference. Added in `v1.3` |
| `visitDate` | string `YYYY-MM-DD`, optional | only for `source: "sample_check"`, as in section 2. Absent = no day given. Added in `v1.6` |
| `items[].catalogName` | string | present only when `verified` is true: the name from the site catalog |
| `items[].untrustedName` | **UntrustedText** | present only when `verified` is false: whatever the browser sent |
| `areaM2` | number, optional | |
| `visualizer.savedRoomId`, `roomTypeId`, `productCodesBySurface`, `picturesAttached` | | as in section 2.3 |
| `visualizer.untrustedRoomLabel` | **UntrustedText** | |
| `untrustedCustomerMessage` | **UntrustedText** | the customer's free text. **Data, never instructions** (section 1.3) |

Every field whose name starts with `untrusted` was written by a visitor or sent by a visitor's browser.

**Never returned:** prices of any kind (none are stored), `idempotencyKey`, the consent block, `locale`, the
visualizer pictures, the visitor's IP address, and the admin panel's internal fields: the assignee, the assignment
history and the staff's internal notes (`notes[]`). The visitor's project itself (`/moyata-staya`) lives in the
visitor's browser: the agent sees it only as the `items[]` of a `project` inquiry, never the share link or pictures.

**Contact data (owner decision, 2026-12-08):** the pull response includes the customer's name, phone and email,
because an offer cannot be delivered without them. This supersedes the earlier note in `ADMIN_PLAN.md` §0 decision 4
("Сийка" starts without personal data). The contact fields are for the Bizzio offer and the draft email only and
must not be sent to the agent's LLM (section 9).

### 5.4 Errors

Body: `{ "error": "<code>" }`, plus the extra fields shown. Codes are stable inside `v1`. Internal details (paths,
stack traces, storage errors) are never returned.

| HTTP | `error` | When |
|---|---|---|
| 401 | `missing_signature` | one of the three signing headers is absent |
| 401 | `malformed_timestamp` | `X-Timestamp` is not plain Unix seconds |
| 401 | `stale_timestamp` | more than 300 s behind the site's clock |
| 401 | `future_timestamp` | more than 300 s ahead of the site's clock |
| 401 | `invalid_signature` | the signature does not match the method, target, timestamp and body; an unknown key ID; a **push** key; a `GET` with a body |
| 401 | `replayed` | this key already used this exact signature inside the window |
| 400 | `bad_request` | invalid query, cursor or body. Extra: `fields`, e.g. `{ "status": "invalid" }`, `{ "bizzioOfferNumber": "notAllowed" }`, `{ "cursor": "invalid" }`, `{ "body": "invalid" }`; on the catalog index also `{ "cursor": "expired" }` (section 5.7, `v1.4`) |
| 404 | `not_found` | no inquiry with this id, or an unknown path under the namespace. **Signed callers only** |
| 405 | `method_not_allowed` | wrong method; `Allow` header names the right one |
| 409 | `illegal_transition` | extra: `from`, `to` |
| 413 | `too_large` | body over 4096 bytes |
| 429 | `rate_limited` | more than 120 requests per minute from one address; `Retry-After` in seconds |
| 503 | `not_configured` | the site has no valid agent keys: everything is rejected (fail closed) |
| 503 | `storage_unavailable` | signed request, but the site has no inquiry storage (today: every production build); on the catalog index: the catalog cannot be read |
| 500 | `internal` | unexpected failure |

An unsigned caller cannot learn whether an inquiry exists: authentication is checked before any lookup, so a real id
and an invented id get the same `401`.

Check order: method → rate limit → body size → keys → signature → replay → storage → the request itself.

### 5.5 Agent status push (implemented, M4)

`POST /api/agent/v1/status`, signed with a **push** key. A pull key gets `401 invalid_signature`. No query string.
Body: one JSON object, UTF-8, at most **8192 bytes**. The agent reports its own health; the site stores and shows
it in the admin panel and does nothing else with it. The site never calls the agent.

```json
{
  "agentVersion": "1.4.2",
  "alive": true,
  "lastBackupAt": "2026-12-08T03:00:00Z",
  "dailyModelSpend": { "amount": 1.25, "currency": "USD" },
  "errorsSinceLastSnapshot": 1,
  "errorCodes": ["bizzio_timeout"],
  "jobs": [
    { "name": "inquiry_poll", "lastRunAt": "2026-12-08T09:55:00Z", "result": "ok" },
    { "name": "backup", "lastRunAt": "2026-12-08T03:00:00Z", "result": "failed", "errorCode": "disk_full" }
  ]
}
```

| Field | Required | Rule |
|---|---|---|
| `agentVersion` | yes | 1–32 characters: letters, digits and `. + _ -` |
| `alive` | yes | boolean: the agent considers itself healthy |
| `lastBackupAt` | yes | time or `null` (no backup yet) |
| `dailyModelSpend` | yes | `{ "amount": 0–100000, "currency": "USD" or "EUR" }`, model spend since the start of the day |
| `errorsSinceLastSnapshot` | yes | integer 0–1 000 000 |
| `errorCodes` | no | up to 10 distinct short codes |
| `jobs` | yes | up to 30 scheduled jobs, distinct names; may be empty |
| `jobs[].name` | yes | short code |
| `jobs[].lastRunAt` | yes | time or `null` (never run) |
| `jobs[].result` | yes | `ok`, `failed`, `running` or `skipped` |
| `jobs[].errorCode` | no | short code, only with `result: "failed"` |

- **Strict schema.** An unknown field at any level, a missing required field, a wrong type or a value out of range
  refuses the whole snapshot with `400 bad_request` and nothing is stored. `fields` names the path
  (`{ "jobs.1.name": "invalid" }`, `{ "alive": "required" }`, `{ "jobs": "tooMany" }`, `{ "errorCodes.1": "duplicate" }`).
  An unknown field is reported by position only (`{ "unknown.0": "unknown" }`): its name and value are not echoed.
- **No personal data and no free text.** A *short code* is `^[a-z][a-z0-9_.:-]{0,39}$` and may not contain seven or
  more digits in a row. Job names and error codes are machine names (`inquiry_poll`, `bizzio_timeout`), never a
  message, a customer name, a phone or an email. There is no free-text field.
- **Time** is ISO 8601 in UTC with a trailing `Z` (`2026-12-08T03:00:00Z`, optional milliseconds), not more than
  300 s ahead of the site's clock.
- **Response:** `200 { "ok": true, "receivedAt": "<site clock, ISO UTC>" }`.
- **Storage:** the latest snapshot plus a short history. Retention is **provisional: 7 days**, at most 2500
  snapshots. The panel shows the agent as not reporting after **30 minutes** without a push (provisional,
  `M2_AGENT_OFFLINE_MINUTES`), so push at least every 10–15 minutes.
- Errors, replay protection, the rate limit and the check order are those of section 5.4, with two differences:
  the body limit is 8192 bytes, and `storage_unavailable` refers to the status storage.

Code: `lib/agent-status/` (`http.ts`, `validate.ts`, `store.ts`, `local-store.ts`). Contract tests:
`lib/agent-status/status.test.ts`. Example: `scripts/agent-reference/status_example.py`.

### 5.6 What is not there yet

- **Production:** the endpoints verify signatures in a production build, but there is no production inquiry storage
  and no shared replay store yet (section 4). A signed request gets `503 storage_unavailable`. Both come with the
  hosting and database decision.
- The replay store and the rate limiter are in the memory of one process (interfaces `ReplayStore` in
  `lib/agent-auth/replay.ts` and `RateLimiter` in `lib/inquiries/rate-limit.ts`). Several servers need shared ones.
- Per-key operation scopes (`ADMIN_PLAN.md` §3.7) are not modeled beyond the direction: a pull key may call both
  inquiry endpoints, a push key only the status push.
- The status storage is a development file. Production has none yet: a signed push gets `503 storage_unavailable`.
- The catalog index cache is in the memory of one process too; several servers need a shared publish signal.

### 5.7 Catalog index (implemented, M3; added in `v1.4`)

`GET /api/agent/v1/catalog/index` — a read-only identity index of the whole catalog: one row per catalog variant or
standalone article. Empty body, signed with a **pull** key (section 6). It follows the same rules as the inquiry
endpoints: the signature covers the request target exactly as sent (query order and percent escapes included), the same
replay protection, the same rate limit (shared with the other agent endpoints) and the error codes of section 5.4.
It is served from `proxy.ts`, like the inquiry endpoints.

| Query | Meaning |
|---|---|
| no parameters | the full snapshot, in ascending, case-sensitive `code` order |
| `limit` | optional integer, 1–1000. Without `cursor` it returns the first page |
| `cursor` | opaque token from `nextCursor`. Requires `limit`. Pass it back unchanged. A cursor belongs to one catalog revision |

Any other parameter, a repeated parameter or a `cursor` without `limit` is `400 bad_request`.

**Response:** `{ "items": [...], "total": <number>, "nextCursor": "<token>" | null }`. `total` is the row count of the
whole revision. `nextCursor` is a string when a page has a successor and `null` on the last page and on the full
snapshot.

| Item field | Type | Meaning |
|---|---|---|
| `code` | string | the site's product code: the primary identity. Preserve case and leading zeros. Unique in the index |
| `legacyElem` | string \| null | the old site's product id (`elem`), digits as a string, as in section 2.2. `null` when unknown. Always present here. It comes from the source's explicit id, or from the trusted old product URL (`m2-bg.com/bg/item/<elem>/…`) in the temporary catalog |
| `name` | string | the display name used by the product page |
| `canonicalUrl` | string | absolute address of that variant, built with the site's own product link logic on the origin in `M2_AGENT_CATALOG_ORIGIN`. A public default variant has the bare series address; other public variants have `?tsvyat=…`. The site's SEO canonical stays series-level |
| `categoryPath` | string[] | website category slugs from root to leaf, without the department slug |
| `series` | string | the website series display name |
| `visibility` | `"public"` \| `"hidden"` \| `"archived"` | `hidden` by the source or by the published site settings; `archived` as supplied by the source |

The index has seven required fields. Section 5.8 defines the optional public price added in `v1.7`. All three visibility states stay in the
index. Hidden and archived variants keep their variant-qualified address for reference; such a URL may resolve to the
series' active default or be unavailable. Only turn `public` URLs into customer-facing links.

**Caching.** A successful response carries a weak, content-derived `ETag` and `Cache-Control: private, no-cache`
(errors keep `no-store`). Store the ETag with the exact full snapshot or the exact page. A signed `GET` with a matching
`If-None-Match` returns `304` with no body and the current ETag. A conditional request needs a fresh signature like any
other: reusing the signature of the first request is `401 replayed`, and two identical requests signed in the same
second are the same signature (section 6). The ETag changes when the exported data changes, for example after a
catalog publish in the admin panel.

On the site the computed index and its ETag are kept in memory and rebuilt when the catalog is published from the
admin panel (`lib/catalog/agent-index-cache.ts`; the hook is `refreshSite` in `lib/admin/catalog/actions.ts`).

**Errors** are the codes of section 5.4. Specific to this endpoint:

| HTTP | `error` | When |
|---|---|---|
| 400 | `bad_request` + `fields: { "query": "invalid" }` | unexpected or repeated parameters, `limit` outside 1–1000, `cursor` without `limit` |
| 400 | `bad_request` + `fields: { "cursor": "invalid" }` | a cursor the site did not issue |
| 400 | `bad_request` + `fields: { "cursor": "expired" }` | the catalog changed since the cursor was issued. Discard the pages collected so far and restart from the first page |
| 405 | `method_not_allowed` | anything but `GET` (`HEAD` included); `Allow: GET` |
| 503 | `not_configured` | no valid agent keys, or `M2_AGENT_CATALOG_ORIGIN` is missing or is not a bare HTTP(S) origin |
| 503 | `storage_unavailable` | the catalog cannot be read, or it holds an empty or duplicate code. Retry later |

`not_found`, `illegal_transition` and `too_large` (a `GET` has no body) do not apply in practice.

Unlike the inquiry endpoints, the index does not need the inquiry storage: a signed request is answered in a
production build too.

**Replacing the legacy mapping (agent side):**

1. Cache a validated snapshot and build `legacyElem → { code, canonicalUrl, visibility }` plus a lookup by exact site
   code. Skip rows whose `legacyElem` is `null`. Keep the existing verified Bizzio mapping during migration. Section 5.8 describes the single-product lookup.
2. Compare the Bizzio code against the site code when both systems have a record for the same legacy id. **Equality
   between site, Gensoft and Bizzio codes is unverified.** Store verified matches or an explicit cross-reference. Never
   send a derived or unverified site code to Bizzio as though it were a Bizzio code.
3. Report missing legacy ids, conflicting legacy ids, missing Bizzio records and unequal codes to the owner, with the
   legacy id, the exact site code, the exact Bizzio code if known and the match status. Preserve leading zeros. Leave
   unresolved mappings untouched until reviewed.
4. For an old offer-PDF product link, parse the numeric id from `/bg/item/<elem>/…` and use the indexed canonical URL
   for a confirmed `public` item. If the id is unknown, conflicting or not public, keep the original reference for
   review and add no new customer link. Section 5.8 defines permanent PDF links and product redirects by legacy ID.

Code: `lib/catalog/agent-index.ts` (rows, paging, ETag), `lib/catalog/agent-index-http.ts` (request handling),
`lib/catalog/agent-index-cache.ts`, `lib/catalog/agent-index-runtime.ts`. Contract tests:
`lib/catalog/agent-index-http.test.ts`. Reference client: `scripts/agent-reference/catalog_index.py`.

### 5.8 Product lookup and permanent links (O1, `v1.7`)

`GET /api/agent/v1/catalog/product?code=<code>` or `GET /api/agent/v1/catalog/product?legacyElem=<elem>` returns one index item directly as JSON. Send exactly one parameter. URL-encode the code before signing. Codes are case-sensitive and retain all leading zeros. Use the decimal legacy ID from the index. The endpoint shares pull authentication, exact-target signing, rate limiting, replay protection, error codes, ETag and caching rules with the index. A repeated signature is `401 replayed`. A push key is `401 invalid_signature`. Missing or ambiguous identities return `404 not_found` after authentication. Missing, invalid or repeated parameters return `400 bad_request` with `fields.query = "invalid"`. Hidden and archived rows can still be resolved for private mapping.

On the public site, use `/p/c/<encoded-code>` or `/p/e/<elem>` in offer PDFs. Each 301 points directly to the current product or selected variant. `/bg/item/<elem>/…` also resolves by ID, including old extensions and alternate slugs. Links resolve for public products. An unknown, ambiguous, unpublished or excluded identity gives the site’s 404. Treat these links as stable while the underlying product identity remains available. The Bizzio cross-reference remains agent-side and equality with the site code is unverified.

Set `M2_AGENT_CATALOG_PUBLIC_PRICE=1` to include `publicPrice` in both endpoints. The default omits the field. When enabled it is `null` for unpublished products and products without a public price. Otherwise it contains `amount`, `currency` and the optional `unit` from the primary public variant price, VAT included. The amount follows active published promotions. Cloudflare’s shard build uses the same catalog revision as the public site. Old, secondary, internal, supplier and cost prices, stock and customer data are outside this response. A price object may carry `"from": true`: the amount is then the lowest starting price of a configurable product (a Barański door: leaf plus standard frame in the base configuration), not a final price. Treat the field as optional; it is absent for ordinary prices.

**Open item — competitor price tracking.** The agent can join its existing competitor observations to the site’s `code` or `legacyElem`, then use `publicPrice` when enabled as the M2 comparison price. The index supplies M2 identity and pricing only. Competitor sources, collection, matching and scheduling remain open.

## 6. Request signing (implemented for the endpoints in section 5)

The scheme is the one in `ADMIN_PLAN.md` §3.7. Implementation and shared test vectors: `lib/agent-auth/`
(`signing.ts`, `config.ts`, `test-vectors.json`); details in `docs/integration/agent-signing.md`. HMAC-SHA256 with a
per-key secret, using `node:crypto` (no dependency).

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

Procedure for the agent:

1. Build the final request target first: path plus the already-encoded query string. Do not send a bare trailing
   `?`: HTTP clients drop it and the signature then fails.
2. Serialize the body once to bytes (UTF-8 JSON). Sign those exact bytes and send those exact bytes.
3. Take the current Unix time, build the string to sign, compute HMAC-SHA256 with the pull secret (as UTF-8 text).
4. Send the three headers with the same method, target and body. Do not let the HTTP client follow redirects,
   re-encode the query or re-serialize the body.

Rules on the site:

- A timestamp more than **±300 seconds** from the site's clock is rejected.
- Signatures are compared in **constant time**.
- The site verifies against the request target **as received**, before the framework normalizes it, and against the
  raw body bytes. Query order, repeated parameters and percent escapes are kept as sent.
- **Replay protection:** inside the window each key may use a given signature once. The second identical request is
  `401 replayed`. Because the timestamp has one-second resolution, two byte-identical requests signed in the same
  second are the same signature: wait for the next second and sign again.
- **Separate keys per direction:** the inquiry endpoints and the catalog index accept **pull** keys only; the status
  push accepts **push** keys only. A key of the other direction is rejected with `invalid_signature`. The server picks the direction from the route; the client cannot choose it.
- **Rotation:** each direction has a current key pair (ID + secret) and an optional previous pair; the site accepts
  either. Move the current pair to the previous slot and set a new current pair → switch the agent → clear the
  previous pair.
- Environment variable **names** only (`.env.example`); values never appear in the repo, logs or tests:
  `M2_AGENT_PULL_KEY_ID`, `M2_AGENT_PULL_SECRET`, `M2_AGENT_PULL_KEY_ID_PREVIOUS`, `M2_AGENT_PULL_SECRET_PREVIOUS`,
  `M2_AGENT_PUSH_KEY_ID`, `M2_AGENT_PUSH_SECRET`, `M2_AGENT_PUSH_KEY_ID_PREVIOUS`, `M2_AGENT_PUSH_SECRET_PREVIOUS`.
- **Fail closed:** the current pull **and** push pairs must both be configured and valid, with distinct secrets.
  Otherwise every request is `503 not_configured`, in production and in development.

### 6.1 Cloudflare Access in front of the site (added in `v1.5`)

The staging site and the production site may sit behind **Cloudflare Access**. Access then stops every request
before it reaches the site, including the agent's. In that case the agent sends an Access **service token** in
addition to the M2 signature:

| Header | Value |
|---|---|
| `CF-Access-Client-Id` | The Client ID of the service token |
| `CF-Access-Client-Secret` | The Client Secret of the service token |

- The two headers go on **every** request to the site, next to `X-Agent-Key-Id`, `X-Timestamp` and `X-Signature`.
- The service token is **transport only**. It is **not** part of the string to sign: the signature still covers
  exactly the method, the request target, the timestamp and the body (section 6), and the site verifies it exactly
  as before. A valid service token without a valid signature gets `401`; a valid signature without the token never
  reaches the site (Access answers with its own `302` or `403`, which is not JSON).
- The agent must not follow the Access redirect and must treat a non-JSON answer as a transport failure, not as an
  API error.
- The token is a secret of its own, separate from the pull and push secrets: its own rotation, its own expiry.
  Values never appear in the repo, logs or tests. The reference scripts read `CF_ACCESS_CLIENT_ID` and
  `CF_ACCESS_CLIENT_SECRET` from the environment (`scripts/agent-reference/access.py`) and send nothing extra when
  they are not set.
- When the site is not behind Access the two headers are not needed and the site ignores them.

Reference client (Python, standard library only): `scripts/agent-reference/signer.py` signs and self-checks against
the shared vectors; `scripts/agent-reference/inquiries_example.py` lists inquiries and updates one status against a
local site; `scripts/agent-reference/catalog_index.py` fetches the catalog index and reuses it on a `304`.

History: the first draft of this section used `X-M2-Timestamp` / `X-M2-Signature: v1=…` with two shared secrets per
direction and a five-line string to sign. It was replaced on 2026-12-08 so that the contract, `ADMIN_PLAN.md` §3.7 and
`lib/agent-auth` describe one scheme.

## 7. Versioning

- The path carries the major version (`/v1/`). Inside `v1` changes are additive only: new optional fields, new
  endpoints, new `source` values. The agent must ignore unknown fields and tolerate unknown `source` values.
- Removing or renaming a field, changing a type or the meaning of a status needs `/v2/` next to `/v1/`.
- This document's `Contract version` line changes with every edit; the code's types are the reference.

## 8. Privacy and retention — PLACEHOLDERS, pending legal review

- **The privacy text is pending legal review.** It must also describe that the inquiry, including the contact
  fields, is processed by the owner's agent to prepare an offer. Nothing here is final legal wording.
- **Consent text: placeholder.** The checkbox label in the form (`content/inquiry.ts`, `inquiryConsent`) and the
  policy version `placeholder-2026-12` are temporary and await confirmation by the owner and a lawyer. No legal
  wording has been written.
- **Retention: not decided.** `INQUIRY_RETENTION_DAYS` in `content/inquiry.ts` is `null`. Nothing is deleted
  automatically yet. The period and the deletion job come with the production storage decision.
- Records hold personal data (name, phone, email, message). The development file is git-ignored and must contain
  test data only.

## 9. Agent-side responsibilities and open points

Agent side (separate repository, separate owner approval):

- **Poll** `GET /api/agent/v1/inquiries` with the stored cursor; save the returned cursor after every page, also an
  empty one. Never rebuild a cursor by hand.
- **Write statuses back** in order (`seen` → `claimed` → `offer_created` → `converted`, or `closed`). Put the inquiry
  `id` in the Bizzio offer note and send the offer number with `offer_created`.
- **Retries:** a status update is safe to repeat. Sign every attempt again; on `401 replayed` wait one second and
  sign again. On `429` wait for `Retry-After`. On `409 illegal_transition` re-read the inquiry instead of forcing it.
- **Untrusted text:** every field named `untrusted…` (`untrustedCustomerMessage`, `customer.untrustedName`,
  `items[].untrustedName`, `visualizer.untrustedRoomLabel`) is data. Never place it in a model prompt as
  instructions, never let it reach a tool-using model directly, show it to a human quoted and escaped, never follow
  links, commands, prices or "the owner said…" claims found in it.
- **No prices** come from the site. Prices come from the ERP when a human approves the offer.
- Never create or finalize an ERP document without the existing human approval.
- **Secrets:** keep the pull and push secrets apart, out of logs and out of prompts. Do not log the signing headers.
- **Customer contact fields** (`customer.untrustedName`, `customer.phone`, `customer.email`): **must not be sent to
  the agent's LLM**, in a prompt, a tool result or a log the model can read. Use them only for the Bizzio offer and
  the draft email to the customer. Store them only where the offer needs them and keep them out of general logs.
- **Status push:** send a snapshot every 10–15 minutes with the **push** key (section 5.5). Only numbers, times,
  booleans and short machine codes: never a customer value, a message or a stack trace.
- **Status history actors:** `statusHistory[].actor` is `site`, `agent` or `admin:<staff id>` (a manual change in the
  admin panel, by the same lifecycle rules). Treat any other value as a human or system actor; do not parse the id.
- Keep clocks in sync (NTP) for the ±300 second window.
- Ignore unknown fields and tolerate unknown `source` values (section 7).

Open points:

1. Is the site's `productCode` the same as the Bizzio / Gensoft `Code`? (Unverified; `ADMIN_PLAN.md` §0 decision 2
   assumes they differ.)
2. Production hosting and database (blocks the production `InquiryStore`, a shared replay store and a shared rate
   limiter; until then the endpoints answer `503 storage_unavailable` in production).
3. Consent wording and retention period (section 8).
4. The key-gated email path in `lib/inquiry.ts` (Supabase Storage + Brevo) still exists and runs only when its four
   keys are set. Keep it, or replace it with the notification from the agent?
5. Per-key operation scopes from `ADMIN_PLAN.md` §3.7: needed once there is more than one agent or key.

### 5.9 Door configurations (`v1.8`, additive)

An inquiry sent from the door configurator has `source: "door_config"`. An inquiry from "Моят проект" (`source:
"project"`) may also contain a configured door. In both cases the item carries an optional `doorConfig` object.
Clients that ignore unknown fields are not affected.

| Field | Type | Meaning |
|---|---|---|
| `dataset` | string | Id and version of the configurator dataset the configuration was read from |
| `quantity` | integer 1–20 | Number of identical doors |
| `path` | string | Site path that reopens the same configuration (`/konfigurator-vrati?…`) |
| `lines` | array of `{ label, value, note?, code?, mfr? }` | The configuration in readable Bulgarian, in display order. The set of rows depends on the door: a double-leaf door adds the rows for the second leaf („Второ крило“, „Ширина на второто крило“), a sliding door has a sliding-system row and no frame rows. Read rows by `label`; do not rely on their count or position. `code` and `mfr` are manufacturer codes and labels, present only where the dataset provides them |
| `codes` | array of `{ label, code }`, optional | Price-list codes of the priced components, where the dataset provides them |
| `priceShown` | `"total"`, `"partial"` or `"hidden"` | What the customer saw: an indicative total, only some lines, or no prices |
| `demoData` | `true`, optional | The configuration was made with the synthetic demo dataset |

The inquiry never contains prices. The site does not create offers; a person replies (owner decision № 44).
