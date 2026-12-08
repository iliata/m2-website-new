# M2 website ↔ M2 agent ("Сийка") integration — master specification

## Purpose
Prepare the new m2-bg.com website so the owner's existing logistics agent ("Сийка") can integrate with it safely. The integration covers three things:
- receiving website inquiries (including visualizer offer requests);
- reading product identity data;
- reporting agent status to the site admin.

The site must never hold agent secrets or trigger consequential business actions.

## Facts from a read-only discovery of the agent (Dec 2026)
- Runtime and inputs:
  - Python system intended to run continuously on a Windows office PC behind NAT.
  - No inbound HTTP API. It long-polls Telegram and watches a Gmail inbox over IMAP.
- Safety model:
  - Consequential actions are gated in code (`pravo.py`) and by the owner's Telegram approval buttons.
  - Bizzio offers are created unfinalized; finalization happens only after a button press.
  - Customer-facing email is draft-only.
- Existing offer flow and follow-up:
  - `/оферта` → summary → ✅ → unfinalized Bizzio offer (type 14), default price list "Продава".
  - A weekday job follows up open offers (`oferti_sled`).
- Inquiry handling:
  - The agent has no website-inquiry handling today.
  - Untrusted text must not reach its tool-using model directly.
- Dependencies on the current site, which the migration will break unless compatibility is provided:
  - the MPanel admin;
  - product URLs `/bg/item/<elem>/…`;
  - an MPanel `elem` ↔ Bizzio `Code` map;
  - offer PDFs that link to m2-bg.com product pages;
  - competitor price tracking keyed by `elem`.
- Product data:
  - The current site gets products from Gensoft via a nightly sync.
  - Articles have a Bizzio `Code` and `WebName`.
  - Whether site, Gensoft and Bizzio codes are identical is UNKNOWN.
- Contract stability: the agent's code is changed live by a self-repair worker, so the contract must be small, versioned and stable.

## Architecture decisions (assumptions, reversible)
- D1 The agent always initiates.
  - It pulls from the site and pushes signed snapshots to the site.
  - The site never calls the agent.
  - The site never stores Telegram, LLM or ERP credentials.
- D2 Authentication uses HMAC-SHA256 signed requests.
  - The signature covers method, path, timestamp and body hash, with a ±5 minute window and constant-time comparison.
  - Separate secrets per direction (pull vs push); accept two active secrets per direction for rotation.
  - Only environment variable names appear in the repo.
- D3 Versioned namespace `/api/agent/v1/*`; only additive changes inside v1.
- D4 The site delivers structured data only.
  - Free-text customer messages are explicitly marked as untrusted content.
  - The site performs no LLM processing of inquiries.
- D5 The site never stores or exposes internal, supplier or cost prices.
- D6 Production database and hosting are not chosen. Storage sits behind an interface with a development adapter until that decision is made.

## Requirements
- R1 Inquiry capture. Every inquiry entry point that exists produces one normalized Inquiry record: contact form, product inquiry, visualizer offer request, showroom visit request.
  - Fields:
    - id, createdAt, source, locale;
    - customer: name, phone, email, preferred contact;
    - consent: given, policy version, timestamp;
    - items: product code, legacy elem (optional), name, optional quantity, unit, surface;
    - optional visualizer block: saved room id, share URL, room type, selected product codes per surface, approximate areas only if the site already computes them;
    - message (untrusted), status, status history;
    - agent refs: optional Bizzio offer number;
    - idempotency key.
  - Behavior:
    - server-side validation;
    - spam protection (honeypot plus rate limiting);
    - duplicate-submission handling;
    - clear success, error and loading states;
    - no real outbound sends.
- R2 Agent pull API.
  - Cursor-paginated list of new or changed inquiries in stable order.
  - Idempotent status transitions: seen → claimed → offer_created → converted | closed, with an optional Bizzio offer number.
  - Every transition is recorded in status history.
  - Minimal PII: only the fields needed to prepare an offer.
- R3 Product identity and migration compatibility.
  - Products carry `code` (primary) and optional `legacyElem`, with a stable canonical URL per product.
  - 301 redirects from `/bg/item/<elem>/…` wherever a mapping is known.
  - A read-only, cacheable catalog index endpoint with code, legacyElem, name, canonical URL, category and visibility (public data only).
- R4 Agent status ingest.
  - A signed push of a non-PII health snapshot: version, alive, last backup, daily model spend, error count, scheduled-job status.
  - Keep the latest snapshot plus short history.
- R5 Admin views behind admin authentication.
  - An inquiry list and detail with status and agent references.
  - An agent status panel.
- R6 Catalog snapshot ingest for `CatalogSource` (code, web name, group, free stock, public price list).
  - BLOCKED until three things are resolved: official Gensoft or Bizzio export availability, code equality across systems, and owner decisions on the public price list and stock visibility.
  - Design only until unblocked.
- R7 Deferred, optional:
  - an aggregate stats endpoint for Telegram digests;
  - a content draft → approve → publish API for bot-driven content.
- R8 Contract documentation.
  - A versioned contract document in the site repo covering endpoints, payloads, auth and signature computation, error codes, versioning rules and agent-side responsibilities.
- R9 Security and privacy.
  - No secrets in the repo; variable names in `.env.example`.
  - The retention policy and consent text are clearly marked placeholders pending owner and legal confirmation.

## Non-goals
- No agent code changes in the site repo.
- No Telegram calls from the site.
- No Bizzio documents created by the site.
- No production deploy, paid services or real customer data.

## Milestones
| ID | Scope | Depends on | Done when |
|---|---|---|---|
| M0 | Discovery of the site repo: forms, visualizer save/offer request, `CatalogSource`, product model and URLs, API routes, storage, auth, admin plans, commands | — | Findings reported; blockers identified |
| M1 | R1 + R8 (draft) + R9: Inquiry model, capture from all existing entry points, storage interface with dev adapter | M0 | Every entry point produces a valid normalized record; tests pass |
| M2 | R2: signed pull API, status transitions, contract tests, reference signing script for the agent side | M1 | Signed requests succeed; unsigned, stale or tampered ones are rejected; idempotency proven |
| M3 | R3: product identity fields, canonical URLs, legacy redirects, catalog index | M0 | Index served; redirect behavior verified with sample mappings |
| M4 | R4 + R5: status ingest and admin views | M2, admin foundation | Admin shows inquiries and agent status from test data |
| M5 | R6: catalog snapshot ingest | Owner answers | Unblocked and accepted separately |
| M6 | R7 | M2 | Optional |

Agent-side work lives in a separate repository and needs owner approval. It gets its own prompt:
- a polling module;
- a notification with buttons in the "Оферти" group that feeds the existing `/оферта` flow;
- the inquiry id in the Bizzio offer note;
- status write-back;
- replacing MPanel reads with the catalog index;
- the status push.
