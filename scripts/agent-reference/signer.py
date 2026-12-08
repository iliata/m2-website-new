"""M2 agent request signing. All signing happens locally."""

import hashlib
import hmac
import json
from pathlib import Path
import re
import time


VECTORS = Path(__file__).resolve().parents[2] / "lib" / "agent-auth" / "test-vectors.json"
MAX_SAFE_INTEGER = 2**53 - 1


def sign_request(method, path, body, key_id, secret, timestamp=None):
    """Return the three headers for an exact request target and raw byte body."""
    seconds = int(time.time()) if timestamp is None else timestamp
    if type(seconds) is not int or not 0 <= seconds <= MAX_SAFE_INTEGER:
        raise ValueError("Invalid Unix timestamp")
    if not re.fullmatch(r"[!#$%&'*+.^_`|~0-9A-Za-z-]+", method):
        raise ValueError("Invalid HTTP method")
    if not re.fullmatch(r"/[!-~]*", path) or "#" in path:
        raise ValueError("Invalid request target")
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,64}", key_id) or not secret.strip():
        raise ValueError("Invalid signing key configuration")

    canonical = "\n".join((method.upper(), path, str(seconds), hashlib.sha256(body).hexdigest()))
    signature = hmac.new(secret.encode("utf-8"), canonical.encode("utf-8"), hashlib.sha256).hexdigest()
    return {"X-Timestamp": str(seconds), "X-Signature": signature, "X-Agent-Key-Id": key_id}


def verify_test_vectors():
    """Run the fixture self-check and return the number of verified vectors."""
    vectors = json.loads(VECTORS.read_text(encoding="utf-8"))
    for case in vectors:
        headers = sign_request(
            case["method"], case["path"], bytes.fromhex(case["bodyHex"]),
            case["keyId"], case["secret"], case["timestamp"],
        )
        if not hmac.compare_digest(headers["X-Signature"], case["signature"]):
            raise ValueError(f"Signature mismatch for vector: {case['name']}")
        if headers["X-Timestamp"] != str(case["timestamp"]) or headers["X-Agent-Key-Id"] != case["keyId"]:
            raise ValueError(f"Header mismatch for vector: {case['name']}")
    return len(vectors)


if __name__ == "__main__":
    print(f"PASS: {verify_test_vectors()} shared signing vectors")
