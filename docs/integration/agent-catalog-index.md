# M3 · Signed catalog index

Merge this document into **M2 agent contract v1**. The implemented headers and environment variables follow the shared [agent signing module](agent-signing.md), which uses `X-Timestamp`, `X-Signature` (bare lowercase hex), and `X-Agent-Key-Id`. The current contract draft calls the legacy field `legacyElem`. M3 spells it `legacyItemId` and uses the numeric type from ADMIN_PLAN §4.1.

## Request

`GET /api/agent/v1/catalog/index` with an empty body and a valid pull signature. Sign the origin-form request target, including the query exactly as sent. Query parameter order and percent escape spelling are part of the signature. On the Next.js Node server, startup instrumentation captures the original HTTP request target before routing and passes it to the route with a process-local integrity check. Deploy through that Node HTTP ingress and test exact targets through any front proxy. Proxy-only runtimes require an equivalent trusted ingress before enabling the endpoint.

| Query | Meaning |
| --- | --- |
| No parameters | Full snapshot in ascending, case-sensitive code order. |
| `limit` | Optional integer from 1 through 1,000. Returns the first page when no cursor is supplied. |
| `cursor` | Opaque token from `nextCursor`. Requires `limit`. Pass it back unchanged. A cursor belongs to one catalog revision. |

Build a lookup locally from the full snapshot or from all pages. Both exact code and legacy ID can be indexed in memory. There is no separate lookup endpoint.

Configure `M2_AGENT_CATALOG_ORIGIN` as the public HTTP(S) origin with no path. In production use HTTPS. The shared signing configuration requires current key pairs for both directions and validates distinct secrets. Only the pull pair and its optional previous key can authenticate this endpoint.

## Success

The JSON response is `{ items, total, nextCursor }`. `total` is the full revision’s item count. `nextCursor` is a string when a page has a successor and `null` on the last page or full snapshot.

| Item field | Type | Meaning |
| --- | --- | --- |
| `code` | string | Primary site identity. Preserve case and leading zeros. There is one item per catalog variant or standalone article. |
| `legacyItemId` | optional integer | Known old MPanel `elem`. Comes from the source’s explicit ID, or from the trusted old product URL in the temporary catalog. |
| `name` | string | Display name used by the product page. |
| `canonicalUrl` | string | Absolute address for that variant, using the existing product link logic. The public default variant has the bare series address and other public variants have `?tsvyat=...`. The site’s SEO canonical stays series-level. |
| `categoryPath` | string[] | Website category slugs from root to leaf, without the department slug. |
| `series` | string | Website series display name. |
| `visibility` | string | `public`, `hidden` by source or published site settings, or `archived` as supplied by the source. |

All three visibility states remain in the index. Hidden and archived variants retain their variant-qualified product address for reference. Such a URL may resolve to the series’ active default or be unavailable while unpublished. Only turn public URLs into customer-facing links. Future source adapters must retain archived rows in the source snapshot even when the public view no longer serves them.

The response contains only the listed fields. The endpoint sends a weak, content-derived `ETag` with `Cache-Control: private, no-cache`. Store the ETag with the exact full snapshot or exact page. An authenticated GET with a matching `If-None-Match` returns 304 with no body and the current ETag. Changed exported data changes the full snapshot ETag. The server can apply its usual HTTP compression.

## Errors and replay

| HTTP | JSON `error` |
| --- | --- |
| 400 | `invalid_query` for unexpected parameters, invalid limits, or invalid cursors |
| 401 | `missing_header`, `malformed_timestamp`, `stale`, `future`, `unknown_key`, `bad_signature` |
| 409 | `snapshot_changed`. Discard partially collected pages and restart from the first page. |
| 503 | `not_configured` for invalid signing configuration or missing/invalid origin. `catalog_unavailable` for an unreadable catalog or invalid source identity. |

HEAD and writes are unsupported. GET requires fresh signing even for conditional requests. Replays within the signature window are harmless because this endpoint has no writes or transitions. There is no replay store here. Inquiry API replay and idempotency are handled independently.

## Replace the legacy mapping

1. Cache a validated snapshot and build `legacyItemId → { code, canonicalUrl, visibility }` plus a lookup by exact site code. Keep the existing verified Bizzio mapping during migration.
2. Compare Bizzio Code against site code when both systems have a record for the same legacy ID. **Equality between site, Gensoft and Bizzio codes is unverified.** Store verified matches or an explicit cross-reference. Never send a derived or unverified site code to Bizzio as though it were a Bizzio Code.
3. Report missing legacy IDs, conflicting legacy IDs, missing Bizzio records and unequal codes to the owner. Include the legacy ID, exact site code, exact Bizzio Code if known, and match status. Preserve leading zeros. Leave unresolved mappings untouched until reviewed.
4. For an old offer-PDF product link, parse the numeric ID from `/bg/item/<elem>/…` and use the indexed canonical URL for a confirmed public item. If the ID is unknown, conflicting or unpublished, retain the original reference for review and omit a new customer link. Existing site redirects are unchanged.
