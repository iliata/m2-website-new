# M2 agent request signing

The office agent initiates all requests. This module verifies the agent's requests; the routes that use it are `GET /api/agent/v1/inquiries` and `POST /api/agent/v1/inquiries/{id}/status` (`lib/inquiries/agent-http.ts`, wired in `proxy.ts`), with replay protection in `lib/agent-auth/replay.ts`. The header names come from [ADMIN_PLAN.md §3.7](../../ADMIN_PLAN.md). The wire format is the same as in [M2 agent contract v1](../AGENT_CONTRACT.md) §6.

## Wire format

| Header | Value |
|---|---|
| `X-Agent-Key-Id` | Public key ID, 1–64 ASCII letters, digits, dots, underscores or hyphens |
| `X-Timestamp` | Non-negative Unix seconds in decimal, with no leading zeroes except `0` |
| `X-Signature` | 64 lowercase hexadecimal characters |

Join the uppercased HTTP method, the exact request target (path and query), the timestamp as sent, and the lowercase hexadecimal SHA-256 of the raw body with one LF between fields. The canonical string has no trailing LF. Use the SHA-256 of zero bytes when there is no body. Keep query order, repeated parameters, percent escapes and any trailing query separator intact. Sign the canonical UTF-8 bytes with HMAC-SHA256. Treat the configured secret as UTF-8 text, including any leading or trailing spaces.

## Server integration

Use the Node.js runtime. Call `loadAgentSecrets()` on the server when initializing the agent API. Both directions require a current key pair. A previous pair is optional and must be configured together. Use a distinct secret for each key and distinct IDs within each direction. Rotate by moving the current pair into the previous slot while switching the current pair to a new ID and secret. Remove the previous pair after the client has switched.

For the signed inquiries pull, the route supplies `"pull"`, the HTTP method, the unmodified origin-form target, the iterable request headers and the raw bytes (zero bytes for an empty GET). Read the body before any decoding or parsing. Confirm that the proxy and framework preserve the signed target at the origin. Pass the server clock in whole Unix seconds, for example `Math.floor(Date.now() / 1000)`. Accept a timestamp at either edge of the ±300 second window. Choose `"push"` in server code for status requests. The client cannot choose the verification direction.

`verifyAgentRequest` returns the verified key ID on success or one of `missing_header`, `malformed_timestamp`, `stale`, `future`, `unknown_key` and `bad_signature`. Configuration and invalid injected clock values throw without including credentials. A route can return a common unauthorized response while keeping the diagnostic code internal.

Authentication here is stateless. Before returning inquiries or processing a push, the route must also enforce the key's operation scope and reject replay according to §3.7. Use a shared atomic replay store for signatures through their last admissible timestamp and reconcile its ordering with `Idempotency-Key` handling. Serve the API over HTTPS and keep auth headers out of logs. No replay state, scope lookup or transport is included in this module.

Both implementations use the [shared vectors](../../lib/agent-auth/test-vectors.json), with synthetic keys and bodies stored as hexadecimal bytes.
