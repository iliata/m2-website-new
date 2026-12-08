# M2 Python reference signer

Run the self-check from the repo root:

```powershell
python scripts/agent-reference/signer.py
```

`sign_request(method, path, body, key_id, secret, timestamp=None)` returns headers for the agent's HTTP client. The timestamp defaults to the current Unix time. Load each key pair from its own environment variables, for example `M2_AGENT_PULL_KEY_ID` and `M2_AGENT_PULL_SECRET` for pull. Use the matching push variables for push. The signer takes the selected pair explicitly.

- **Pull** — prepare the origin-form GET target including its final encoded query string. Pass `b""` for an empty body.
- **Push** — serialize the snapshot once, encode it as UTF-8 bytes, then pass those exact bytes to the signer and the HTTP client. For JSON, set `Content-Type: application/json` separately.

If using `urllib.parse.urlencode`, call it before signing. Keep the final query unchanged when constructing the request. The client must send the returned headers with that same method, target and body. For rotation, switch the client to the new key pair after the server accepts it. The self-check only reads local fixtures and makes no HTTP requests.

## Catalog index example

`catalog_index.py` fetches the full signed snapshot, saves it with its ETag and reuses it on a 304. With the pull key ID and secret set in the process environment, run:

```powershell
python -B scripts/agent-reference/catalog_index.py --origin http://127.0.0.1:3080 --cache .tmp/agent-catalog-cache.json
```

Run the same command again to exercise the cached response. Use an HTTPS site origin on the agent PC. The script prints counts and one legacy ID mapping to a site code and product URL. See [the catalog index contract](../../docs/integration/agent-catalog-index.md) for the Bizzio migration.
