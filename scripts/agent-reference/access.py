"""Cloudflare Access service token headers for a site that sits behind Access (docs/AGENT_CONTRACT.md section 6.1).

The token only gets the request through Access. It is not part of the M2 signature: `signer.sign_request` signs
the method, the request target, the timestamp and the body, and nothing else. Both values come from the process
environment and are never printed.
"""
import os


def access_headers():
    """The two Access headers when both variables are set, otherwise nothing."""
    client_id = os.environ.get("CF_ACCESS_CLIENT_ID", "").strip()
    client_secret = os.environ.get("CF_ACCESS_CLIENT_SECRET", "").strip()
    if not client_id or not client_secret:
        return {}
    return {"CF-Access-Client-Id": client_id, "CF-Access-Client-Secret": client_secret}


def remote_headers(base):
    """Extra headers for a site that is not on this machine: a descriptive User-Agent plus the Access token.

    Hosts on workers.dev refuse the default Python User-Agent (error 1010, Browser Integrity Check) before the
    request reaches the site. For a loopback address this returns only what `access_headers` returns.
    """
    headers = access_headers()
    if base.lower().startswith("https://"):
        headers["User-Agent"] = "m2-agent-reference/1.0"
    return headers
