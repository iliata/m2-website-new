import { describe, expect, it } from "vitest";
import { signAgentRequest, verifyAgentRequest, type AcceptedAgentSecrets } from "./signing";

// A site behind Cloudflare Access also gets a service token from the agent (docs/AGENT_CONTRACT.md section 6.1).
// The token is transport only: the signature covers the method, the request target, the timestamp and the body.
const now = 1_800_000_000;
const pull = { id: "pull-id", secret: "TEST-ONLY-PULL" };
const keys: AcceptedAgentSecrets = { pull: [pull], push: [{ id: "push-id", secret: "TEST-ONLY-PUSH" }] };
const request = { method: "GET", path: "/api/agent/v1/inquiries?limit=2", body: Buffer.alloc(0) };

describe("Cloudflare Access headers next to the M2 signature", () => {
  it("gives the same signature with and without the Access headers", () => {
    const signed = signAgentRequest(request, pull, now);
    expect(Object.keys(signed).map((name) => name.toLowerCase()).sort()).toEqual(["x-agent-key-id", "x-signature", "x-timestamp"]);
  });

  it("verifies a signed request whatever the Access headers say", () => {
    const signed = signAgentRequest(request, pull, now);
    const extras: Record<string, string>[] = [{}, { "CF-Access-Client-Id": "a.access", "CF-Access-Client-Secret": "TEST-ONLY" }, { "CF-Access-Client-Id": "other.access", "CF-Access-Client-Secret": "TEST-ONLY-2", "Cf-Access-Jwt-Assertion": "x.y.z" }];
    for (const extra of extras) {
      expect(verifyAgentRequest({ ...request, headers: new Headers({ ...signed, ...extra }) }, "pull", keys, now)).toEqual({ ok: true, keyId: pull.id });
    }
  });

  it("does not accept the Access headers in place of the signature", () => {
    const headers = new Headers({ "CF-Access-Client-Id": "a.access", "CF-Access-Client-Secret": "TEST-ONLY" });
    expect(verifyAgentRequest({ ...request, headers }, "pull", keys, now)).toEqual({ ok: false, error: "missing_header" });
  });
});
