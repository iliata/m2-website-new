"""Fetch, cache and inspect an M2 catalog snapshot with the site's pull key (docs/AGENT_CONTRACT.md, section 5.7)."""

import argparse
from collections import Counter
import gzip
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from access import remote_headers
from signer import sign_request

TARGET = "/api/agent/v1/catalog/index"
LOOKUP = "/api/agent/v1/catalog/product"


class NoRedirect(HTTPRedirectHandler):
    """Keep signing headers at the origin the operator configured."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def read_cache(path, url):
    try:
        cache = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if isinstance(cache, dict) and cache.get("url") == url and isinstance(cache.get("etag"), str):
        snapshot = cache.get("snapshot")
        if isinstance(snapshot, dict) and isinstance(snapshot.get("items"), list):
            return cache
    return None


def save_cache(path, cache):
    path.parent.mkdir(parents=True, exist_ok=True)
    output = NamedTemporaryFile("w", dir=path.parent, encoding="utf-8", delete=False)
    temporary = Path(output.name)
    try:
        with output:
            json.dump(cache, output, ensure_ascii=False)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def validated_origin(origin):
    parsed = urlsplit(origin)
    if (parsed.scheme not in ("https", "http") or not parsed.hostname or parsed.username is not None
            or parsed.path not in ("", "/") or parsed.query or parsed.fragment or "?" in origin or "#" in origin):
        raise ValueError("Set --origin to a site origin with no path, query or credentials.")
    return origin.rstrip("/")


def fetch_index(origin, key_id, secret, cache_path):
    origin = validated_origin(origin)
    url = origin + TARGET
    cached = read_cache(cache_path, url)
    headers = sign_request("GET", TARGET, b"", key_id, secret)
    headers["Accept-Encoding"] = "gzip"
    # Behind Cloudflare Access: the service token rides along; it is not part of the signature.
    headers.update(remote_headers(origin))
    if cached:
        headers["If-None-Match"] = cached["etag"]
    opener = build_opener(ProxyHandler({}), NoRedirect())
    try:
        with opener.open(Request(url, headers=headers), timeout=30) as reply:
            payload = reply.read()
            encoding = reply.headers.get("Content-Encoding", "identity")
            if encoding == "gzip":
                body = gzip.decompress(payload)
            elif encoding == "identity":
                body = payload
            else:
                raise ValueError("Unsupported content encoding.")
            snapshot = json.loads(body)
            if snapshot.get("nextCursor") is not None or len(snapshot["items"]) != snapshot["total"]:
                raise ValueError("Incomplete catalog snapshot.")
            etag = reply.headers.get("ETag")
            if not etag:
                raise ValueError("Catalog index response has no ETag.")
            save_cache(cache_path, {"url": url, "etag": etag, "snapshot": snapshot})
            return snapshot, f"HTTP 200 · {len(body)} JSON bytes · {len(payload)} transfer bytes ({encoding})"
    except HTTPError as exc:
        if exc.code == 304 and cached:
            return cached["snapshot"], "HTTP 304 · reused the local snapshot"
        raise


def fetch_product(origin, key_id, secret, code=None, legacy_elem=None):
    origin = validated_origin(origin)
    if (code is None) == (legacy_elem is None):
        raise ValueError("Provide exactly one product identity.")
    target = LOOKUP + "?" + urlencode({"code": code} if code is not None else {"legacyElem": legacy_elem})
    headers = sign_request("GET", target, b"", key_id, secret)
    headers.update(remote_headers(origin))
    opener = build_opener(ProxyHandler({}), NoRedirect())
    with opener.open(Request(origin + target, headers=headers), timeout=30) as reply:
        return json.load(reply)


def offer_links(origin, item):
    if item["visibility"] != "public":
        return []
    links = [origin.rstrip("/") + "/p/c/" + quote(item["code"], safe="")]
    if item["legacyElem"] is not None:
        links.append(origin.rstrip("/") + "/p/e/" + item["legacyElem"])
    return links


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", required=True, help="Site origin, including scheme")
    parser.add_argument("--cache", type=Path, default=Path.home() / ".cache/m2-agent/catalog-index.json")
    identity = parser.add_mutually_exclusive_group()
    identity.add_argument("--code", help="Look up one exact site product code")
    identity.add_argument("--legacy-elem", help="Look up one old MPanel product number")
    args = parser.parse_args()
    key_id = os.environ.get("M2_AGENT_PULL_KEY_ID", "")
    secret = os.environ.get("M2_AGENT_PULL_SECRET", "")
    try:
        if args.code is not None or args.legacy_elem is not None:
            item = fetch_product(args.origin, key_id, secret, args.code, args.legacy_elem)
            print(json.dumps({"product": item, "offerLinks": offer_links(args.origin, item)}, ensure_ascii=False))
            return
        snapshot, status = fetch_index(args.origin, key_id, secret, args.cache)
    except HTTPError as exc:
        # the body is {"error": "<contract code>"}; print only a short code-shaped value
        try:
            raw = exc.read()
            if exc.headers.get("Content-Encoding") == "gzip":
                raw = gzip.decompress(raw)
            code = json.loads(raw).get("error")
        except (OSError, ValueError, AttributeError):
            code = None
        code = code if isinstance(code, str) and code.replace("_", "").isalnum() and len(code) <= 40 else "unknown"
        parser.exit(1, f"Catalog request failed with HTTP {exc.code} ({code}).\n")
    except (URLError, OSError, ValueError) as exc:
        parser.exit(1, f"Catalog request failed: {exc.reason if isinstance(exc, URLError) else type(exc).__name__}.\n")

    counts = dict.fromkeys(("public", "hidden", "archived"), 0)
    counts.update(Counter(row["visibility"] for row in snapshot["items"]))
    # legacyElem is always present: the old site's id as a string, or null when unknown
    legacy = [row for row in snapshot["items"] if isinstance(row.get("legacyElem"), str)]
    print(status)
    print(f'Total: {snapshot["total"]} · by visibility: {counts} · with legacyElem: {len(legacy)}')
    if legacy:
        item = legacy[0]
        print(f'Sample: {item["legacyElem"]} -> site code {item["code"]} -> {item["canonicalUrl"]}')


if __name__ == "__main__":
    main()
