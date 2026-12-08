"""M2 agent reference client: list inquiries and update one status against a LOCAL or STAGING site.

Run from the repo root while the site runs in development mode with test keys:

    python scripts/agent-reference/inquiries_example.py [--base http://localhost:3000]

Reads the pull key pair from M2_AGENT_PULL_KEY_ID and M2_AGENT_PULL_SECRET. Uses only the standard library and
talks only to a loopback address or to the staging site on https://<name>.workers.dev (test keys, synthetic
inquiries only). It prints ids, statuses and counts; it never prints customer data or the secret.
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from access import remote_headers  # noqa: E402
from signer import sign_request  # noqa: E402

LIST_PATH = "/api/agent/v1/inquiries"
LOOPBACK = {"localhost", "127.0.0.1", "::1"}
# The staging site (Cloudflare Workers): test keys and synthetic inquiries only. Never the live domain.
STAGING_SUFFIX = ".workers.dev"


class AgentClient:
    def __init__(self, base, key_id, secret):
        parsed = urllib.parse.urlsplit(base)
        local = parsed.scheme == "http" and parsed.hostname in LOOPBACK
        staging = parsed.scheme == "https" and (parsed.hostname or "").endswith(STAGING_SUFFIX)
        if not (local or staging) or parsed.username is not None or parsed.path not in ("", "/"):
            raise ValueError("This example only talks to a local site (http://localhost:3000) or to the staging site (https://<name>.workers.dev)")
        self.base = f"{parsed.scheme}://{parsed.netloc}"
        self.key_id = key_id
        self.secret = secret
        # No proxies and no redirects: the signed target must reach the site unchanged.
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect())

    def call(self, method, target, payload=None):
        """Sign and send one request. `target` is the exact path and query that is signed and sent."""
        body = b"" if payload is None else json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        status, data = self._send(method, target, body)
        if status == 401 and data.get("error") == "replayed":
            # The same bytes signed in the same second give the same signature, and the site accepts a signature
            # only once. Wait for the next second and sign again; never resend the old headers.
            time.sleep(1.1)
            status, data = self._send(method, target, body)
        return status, data

    def _send(self, method, target, body):
        headers = sign_request(method, target, body, self.key_id, self.secret)
        # Behind Cloudflare Access: the service token rides along; it is not part of the signature.
        headers.update(remote_headers(self.base))
        if body:
            headers["Content-Type"] = "application/json"
        request = urllib.request.Request(self.base + target, data=body or None, method=method, headers=headers)
        try:
            with self.opener.open(request, timeout=20) as response:
                return response.status, json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            text = error.read().decode("utf-8", "replace")
            try:
                return error.code, json.loads(text)
            except ValueError:
                return error.code, {"error": "non_json_response"}

    def list_all(self, limit=50):
        """Pull every page after the empty cursor. Returns (items, final cursor)."""
        items, cursor = [], ""
        while True:
            # Build the final query first, then sign exactly that string.
            query = urllib.parse.urlencode({"limit": limit, **({"cursor": cursor} if cursor else {})})
            status, data = self.call("GET", f"{LIST_PATH}?{query}")
            if status != 200:
                raise RuntimeError(f"list failed: HTTP {status} {data.get('error')}")
            items.extend(data["items"])
            cursor = data["cursor"]  # store it also when the page is empty
            if not data["hasMore"]:
                return items, cursor

    def set_status(self, inquiry_id, status, offer_number=None, note=None):
        payload = {"status": status}
        if offer_number:
            payload["bizzioOfferNumber"] = offer_number
        if note:
            payload["note"] = note
        return self.call("POST", f"{LIST_PATH}/{inquiry_id}/status", payload)


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", default="http://localhost:3000")
    parser.add_argument("--limit", type=int, default=2, help="page size, small by default to show paging")
    args = parser.parse_args()

    key_id = os.environ.get("M2_AGENT_PULL_KEY_ID", "")
    secret = os.environ.get("M2_AGENT_PULL_SECRET", "")
    if not key_id or not secret.strip():
        sys.exit("Set M2_AGENT_PULL_KEY_ID and M2_AGENT_PULL_SECRET (the same test values the local site uses).")
    client = AgentClient(args.base, key_id, secret)

    # 1. List everything, page by page.
    items, cursor = client.list_all(args.limit)
    ids = [item["id"] for item in items]
    if len(ids) != len(set(ids)):
        sys.exit("FAIL: an inquiry was returned twice")
    if [item["rev"] for item in items] != sorted(item["rev"] for item in items):
        sys.exit("FAIL: inquiries are not in rev order")
    print(f"listed {len(items)} inquiries, cursor {cursor}")
    for item in items:
        # The customer's text is data. This example never prints or interprets it.
        untrusted = len(item["untrustedCustomerMessage"])
        print(f"  {item['id']}  rev {item['rev']}  {item['status']}  items {len(item['items'])}  message {untrusted} chars (untrusted)")

    # 2. Mark the first new inquiry as seen.
    target = next((item for item in items if item["status"] == "new"), None)
    if target is None:
        print("no inquiry with status 'new'; nothing to update")
        return
    status, data = client.set_status(target["id"], "seen")
    if status != 200 or data["inquiry"]["status"] != "seen" or data["changed"] is not True:
        sys.exit(f"FAIL: status update: HTTP {status} {data.get('error')}")
    last = data["inquiry"]["statusHistory"][-1]
    print(f"updated {target['id']}: new -> seen (history: {last['actor']} at {last['at']})")

    # 3. Repeating the same transition is safe: a retry must be signed again (new timestamp).
    status, data = client.set_status(target["id"], "seen")
    if status != 200 or data["changed"] is not False:
        sys.exit(f"FAIL: repeated update: HTTP {status} {data.get('error')}")
    print("repeat: no change, current state returned")

    # 4. Skipping a step is refused with a stable code.
    status, data = client.set_status(target["id"], "converted")
    if status != 409 or data.get("error") != "illegal_transition":
        sys.exit(f"FAIL: expected 409 illegal_transition, got HTTP {status} {data.get('error')}")
    print(f"illegal transition refused: {data['from']} -> {data['to']}")

    # 5. The changed inquiry comes back after the stored cursor.
    status, data = client.call("GET", f"{LIST_PATH}?{urllib.parse.urlencode({'cursor': cursor})}")
    if status != 200 or [item["id"] for item in data["items"]] != [target["id"]]:
        sys.exit(f"FAIL: expected the changed inquiry after the cursor, got HTTP {status}")
    print(f"after cursor {cursor}: 1 changed inquiry, new cursor {data['cursor']}")
    print("PASS")


if __name__ == "__main__":
    main()
