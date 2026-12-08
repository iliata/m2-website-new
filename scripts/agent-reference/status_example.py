"""Push one agent status snapshot to a local or staging site (docs/AGENT_CONTRACT.md section 5.5).

Standard library only. It refuses any base address that is not loopback or the staging site on *.workers.dev. The snapshot carries numbers, times,
booleans and short machine names only: no customer data and no free text. The request is signed with the PUSH key;
the pull key is refused for this endpoint.

    python scripts/agent-reference/status_example.py --base http://localhost:3250
"""
import argparse
import os
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inquiries_example import AgentClient  # noqa: E402

STATUS_PATH = "/api/agent/v1/status"


def iso(moment):
    """UTC, ISO 8601 with a trailing Z: the only time format the site accepts."""
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def build_snapshot(now):
    return {
        "agentVersion": "1.4.2",
        "alive": True,
        "lastBackupAt": iso(now - timedelta(hours=7)),
        "dailyModelSpend": {"amount": 1.25, "currency": "USD"},
        "errorsSinceLastSnapshot": 1,
        # Short machine codes only: lowercase letters, digits and _ . : - (never a message or a customer value).
        "errorCodes": ["bizzio_timeout"],
        "jobs": [
            {"name": "inquiry_poll", "lastRunAt": iso(now - timedelta(minutes=3)), "result": "ok"},
            {"name": "backup", "lastRunAt": iso(now - timedelta(hours=7)), "result": "failed", "errorCode": "disk_full"},
            {"name": "digest", "lastRunAt": None, "result": "skipped"},
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", default="http://localhost:3000")
    args = parser.parse_args()

    push = (os.environ.get("M2_AGENT_PUSH_KEY_ID", ""), os.environ.get("M2_AGENT_PUSH_SECRET", ""))
    pull = (os.environ.get("M2_AGENT_PULL_KEY_ID", ""), os.environ.get("M2_AGENT_PULL_SECRET", ""))
    if not push[0] or not push[1].strip():
        sys.exit("Set M2_AGENT_PUSH_KEY_ID and M2_AGENT_PUSH_SECRET (the same test values the local site uses).")

    snapshot = build_snapshot(datetime.now(timezone.utc))

    # 1. A signed push stores the snapshot.
    status, data = AgentClient(args.base, *push).call("POST", STATUS_PATH, snapshot)
    if status != 200 or data.get("ok") is not True:
        sys.exit(f"FAIL: push: HTTP {status} {data.get('error')} {data.get('fields')}")
    print(f"snapshot stored, received at {data['receivedAt']}")

    # 2. The pull key is not accepted here.
    if pull[0] and pull[1].strip():
        status, data = AgentClient(args.base, *pull).call("POST", STATUS_PATH, snapshot)
        if status != 401 or data.get("error") != "invalid_signature":
            sys.exit(f"FAIL: expected 401 invalid_signature for the pull key, got HTTP {status} {data.get('error')}")
        print("pull key refused: 401 invalid_signature")

    # 3. The schema is strict: an unknown field refuses the whole snapshot and nothing is stored.
    status, data = AgentClient(args.base, *push).call("POST", STATUS_PATH, {**snapshot, "note": "free text is not accepted"})
    if status != 400 or data.get("error") != "bad_request":
        sys.exit(f"FAIL: expected 400 bad_request for an unknown field, got HTTP {status} {data.get('error')}")
    print(f"unknown field refused: 400 bad_request {data.get('fields')}")

    print("PASS")


if __name__ == "__main__":
    main()
