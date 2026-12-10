"""Show that the agent endpoints refuse unsigned, tampered and replayed requests (docs/AGENT_CONTRACT.md section 4).

    python scripts/agent-reference/rejections_example.py [--base http://localhost:3000]

Standard library only; loopback or the staging site on https://<name>.workers.dev. Reads the pull key pair from
M2_AGENT_PULL_KEY_ID and M2_AGENT_PULL_SECRET. It changes nothing on the site and prints status codes and error
codes only, never the secret.
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from access import remote_headers  # noqa: E402
from inquiries_example import AgentClient, LIST_PATH  # noqa: E402
from signer import sign_request  # noqa: E402

INDEX_PAGE = "/api/agent/v1/catalog/index?limit=1"
PRODUCT_LOOKUP = "/api/agent/v1/catalog/product?legacyElem=3"
ENDPOINTS = [("GET", LIST_PATH + "?limit=1"), ("GET", INDEX_PAGE), ("GET", PRODUCT_LOOKUP), ("POST", "/api/agent/v1/status")]


def send(client, method, target, headers):
    """One request with exactly these headers. Returns (status, error code or None)."""
    body = b"{}" if method == "POST" else None
    # Behind Cloudflare Access every request carries the service token, also the ones the site must refuse:
    # the refusals below come from the site's own signature check, not from Access.
    headers = {**headers, **remote_headers(client.base)}
    if body:
        headers = {**headers, "Content-Type": "application/json"}
    request = urllib.request.Request(client.base + target, data=body, method=method, headers=headers)
    try:
        with client.opener.open(request, timeout=30) as response:
            response.read()
            return response.status, None
    except urllib.error.HTTPError as error:
        try:
            return error.code, json.loads(error.read().decode("utf-8", "replace")).get("error")
        except ValueError:
            return error.code, "non_json_response"


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", default="http://localhost:3000")
    args = parser.parse_args()
    key_id = os.environ.get("M2_AGENT_PULL_KEY_ID", "")
    secret = os.environ.get("M2_AGENT_PULL_SECRET", "")
    if not key_id or not secret.strip():
        sys.exit("Set M2_AGENT_PULL_KEY_ID and M2_AGENT_PULL_SECRET (the same test values the site uses).")
    client = AgentClient(args.base, key_id, secret)
    failed = False

    def expect(label, got, status, error=None):
        nonlocal failed
        ok = got[0] == status and (error is None or got[1] == error)
        failed = failed or not ok
        print(f"{'PASS' if ok else 'FAIL'}  {label}: HTTP {got[0]} {got[1] or ''}".rstrip())

    # 1. No signature headers at all: every endpoint refuses.
    for method, target in ENDPOINTS:
        expect(f"unsigned {method} {target.split('?')[0]}", send(client, method, target, {}), 401)

    # 2. A signature made with another secret.
    target = LIST_PATH + "?limit=1"
    forged = sign_request("GET", target, b"", key_id, secret + "x")
    expect("wrong secret", send(client, "GET", target, forged), 401, "invalid_signature")

    # 3. A valid signature for a different address.
    moved = sign_request("GET", LIST_PATH + "?limit=2", b"", key_id, secret)
    expect("signature for another address", send(client, "GET", target, moved), 401, "invalid_signature")

    # 4. An old timestamp.
    old = sign_request("GET", target, b"", key_id, secret, int(time.time()) - 3600)
    expect("timestamp one hour old", send(client, "GET", target, old), 401)

    # 5. The same signed request twice: accepted once, then refused as a replay.
    time.sleep(1.1)
    headers = sign_request("GET", target, b"", key_id, secret)
    expect("signed request, first time", send(client, "GET", target, headers), 200)
    expect("the same signed request again", send(client, "GET", target, headers), 401, "replayed")

    # 6. Replay protection also covers the catalog index and the single-product lookup.
    for label, path in [("catalog index", INDEX_PAGE), ("product lookup", PRODUCT_LOOKUP)]:
        headers = sign_request("GET", path, b"", key_id, secret)
        expect(f"{label}, first time", send(client, "GET", path, headers), 200)
        expect(f"{label}, same signature again", send(client, "GET", path, headers), 401, "replayed")

    if failed:
        sys.exit("FAIL")
    print("PASS")


if __name__ == "__main__":
    main()
