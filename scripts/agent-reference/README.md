# M2 Python reference signer

Run the self-check from the repo root:

```powershell
python scripts/agent-reference/signer.py
```

`sign_request(method, path, body, key_id, secret, timestamp=None)` returns headers for the agent's HTTP client. The timestamp defaults to the current Unix time. Load each key pair from its own environment variables, for example `M2_AGENT_PULL_KEY_ID` and `M2_AGENT_PULL_SECRET` for pull. Use the matching push variables for push. The signer takes the selected pair explicitly.

- **Pull** — prepare the origin-form GET target including its final encoded query string. Pass `b""` for an empty body.
- **Push** — serialize the snapshot once, encode it as UTF-8 bytes, then pass those exact bytes to the signer and the HTTP client. For JSON, set `Content-Type: application/json` separately.

If using `urllib.parse.urlencode`, call it before signing. Keep the final query unchanged when constructing the request. The client must send the returned headers with that same method, target and body. For rotation, switch the client to the new key pair after the server accepts it. The self-check only reads local fixtures and makes no HTTP requests.
