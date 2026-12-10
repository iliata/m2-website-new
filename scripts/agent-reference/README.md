# M2 Python reference signer

Run the self-check from the repo root:

```powershell
python scripts/agent-reference/signer.py
```

`sign_request(method, path, body, key_id, secret, timestamp=None)` returns headers for the agent's HTTP client. The timestamp defaults to the current Unix time. Load each key pair from its own environment variables, for example `M2_AGENT_PULL_KEY_ID` and `M2_AGENT_PULL_SECRET` for pull. Use the matching push variables for push. The signer takes the selected pair explicitly.

- **Pull** — prepare the origin-form GET target including its final encoded query string. Pass `b""` for an empty body.
- **Push** — serialize the snapshot once, encode it as UTF-8 bytes, then pass those exact bytes to the signer and the HTTP client. For JSON, set `Content-Type: application/json` separately.

If using `urllib.parse.urlencode`, call it before signing. Keep the final query unchanged when constructing the request. The client must send the returned headers with that same method, target and body. For rotation, switch the client to the new key pair after the server accepts it. The self-check only reads local fixtures and makes no HTTP requests.

## Example: list inquiries and update one status

`inquiries_example.py` is a runnable client for the two inquiry endpoints (`docs/AGENT_CONTRACT.md` §5). It uses only the standard library and refuses any base address that is not loopback or the staging site (`https://<name>.workers.dev`, test keys and synthetic inquiries only).

Start the site in development mode with test keys and a test store file. The values below are placeholders for local testing, not secrets:

```powershell
$env:INQUIRY_LOCAL_STORE='D:\dev-cache\tmp\agent-api-check.json'; $env:M2_AGENT_PULL_KEY_ID='pull-local-test'; $env:M2_AGENT_PULL_SECRET='TEST-ONLY-NOT-A-SECRET-pull-local'; $env:M2_AGENT_PUSH_KEY_ID='push-local-test'; $env:M2_AGENT_PUSH_SECRET='TEST-ONLY-NOT-A-SECRET-push-local'; npx next dev -p 3250
```

In a second terminal with the same variables set, seed three synthetic inquiries and check the API:

```powershell
$env:BASE_URL='http://localhost:3250'; npx tsx scripts/check-agent-api.ts
```

Then run the example:

```powershell
python scripts/agent-reference/inquiries_example.py --base http://localhost:3250
```

The example pages through the list with a small limit, marks the first `new` inquiry as `seen`, repeats the update (no change), shows that skipping a step is refused with `409 illegal_transition`, and pulls the changed inquiry after the stored cursor. It prints ids, statuses and counts only. The customer's text is never printed or interpreted.

Things the example shows on purpose:

- Build the final query string first, then sign exactly that target.
- Serialize the JSON body once and send the same bytes that were signed.
- A retry is signed again. Two byte-identical requests signed in the same second have the same signature, so the site answers `401 replayed`; wait one second and sign again.
- Redirects and proxies are disabled so the signed target reaches the site unchanged.

## Example: push the agent status

`status_example.py` sends one health snapshot to `POST /api/agent/v1/status` (`docs/AGENT_CONTRACT.md` §5.5). It is signed with the **push** key. The example also shows that the pull key is refused and that an unknown field refuses the whole snapshot.

Start the site as above, with one more variable for the test status file:

```powershell
$env:AGENT_STATUS_LOCAL_STORE='D:\dev-cache\tmp\agent-status-check.json'
```

Then, with the same variables set:

```powershell
python scripts/agent-reference/status_example.py --base http://localhost:3250
```

The snapshot holds numbers, times, booleans and short machine names only. Never put a customer value, a message or a stack trace in it: the schema has no free-text field and refuses anything that is not a short lowercase code.

## Catalog index example

`catalog_index.py` fetches the full signed snapshot (contract section 5.7, `v1.4`), saves it with its ETag and reuses it on a 304. The site needs `M2_AGENT_CATALOG_ORIGIN` next to the agent keys. With the pull key ID and secret set in the process environment, run:

```powershell
python -B scripts/agent-reference/catalog_index.py --origin http://localhost:3250 --cache .tmp/agent-catalog-cache.json
```

Run the same command again to exercise the cached response (`HTTP 304`). Each run signs a fresh request: the site accepts a signature once, so two runs inside the same second get `401 replayed`. Use an HTTPS site origin on the agent PC. The script prints counts and one `legacyElem` mapping to a site code and product URL; on a refusal it prints the HTTP status and the contract error code. See [section 5.7 of the contract](../../docs/AGENT_CONTRACT.md) for the Bizzio migration.

For a signed single-product lookup, pass the exact `--code` or `--legacy-elem` from the index:

```powershell
python -B scripts/agent-reference/catalog_index.py --origin http://localhost:3250 --legacy-elem 3
```

The lookup prints the product row and eligible permanent PDF links. Set `M2_AGENT_CATALOG_PUBLIC_PRICE=1` on the site to include the VAT-inclusive public price. See [contract v1.7](../../docs/AGENT_CONTRACT.md#58-product-lookup-and-permanent-links-o1-v17).

## Behind Cloudflare Access

When the site sits behind Cloudflare Access (the staging site does), set `CF_ACCESS_CLIENT_ID` and
`CF_ACCESS_CLIENT_SECRET` in the process environment to the two values of an Access service token. Every script
then sends them as `CF-Access-Client-Id` and `CF-Access-Client-Secret` (`access.py`). Without the variables the
scripts send exactly what they sent before. The token is not part of the M2 signature and is never printed
(`docs/AGENT_CONTRACT.md` section 6.1).

## Refusals and the staging site

`rejections_example.py` checks unsigned requests to inquiries, the catalog index, product lookup and status. It also checks a wrong secret, a signature for another address, an old timestamp, and replayed requests (`401 replayed`). It changes nothing on the site and uses legacy item `3` from the temporary catalog.

```
python scripts/agent-reference/rejections_example.py --base http://localhost:3250
```

The same four scripts run against the staging site on Cloudflare Workers with `--base https://<name>.workers.dev` (`--origin` for `catalog_index.py`). The key IDs and secrets come from the process environment, as above; they are the test values set on the staging Worker with `wrangler secret put`.
