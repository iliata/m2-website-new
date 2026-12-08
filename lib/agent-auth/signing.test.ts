import { describe, expect, it } from "vitest";
import {
  agentHeaders,
  signAgentRequest,
  verifyAgentRequest,
  type AcceptedAgentSecrets,
  type AgentDirection,
  type AgentKey,
} from "./signing";
import vectors from "./test-vectors.json";

const now = 1_800_000_000;
const pull = { id: "shared-id", secret: "TEST-ONLY-PULL-CURRENT" };
const push = { id: "shared-id", secret: "TEST-ONLY-PUSH-CURRENT" };
const previous = { id: "previous-id", secret: "TEST-ONLY-PULL-PREVIOUS" };
const keys: AcceptedAgentSecrets = { pull: [pull, previous], push: [push] };
const request = {
  method: "POST",
  path: "/api/agent/v1/inquiries/example/events?tag=%2f&tag=%2F",
  body: Buffer.from('{"status":"Прието"}', "utf8"),
};
const headersFor = (key = pull, stamp = now) => new Headers(signAgentRequest(request, key, stamp));

describe("M2 agent request verification", () => {
  it("verifies a valid request with case-insensitive header lookup", () => {
    expect(verifyAgentRequest({ ...request, headers: headersFor() }, "pull", keys, now)).toEqual({ ok: true, keyId: pull.id });
  });

  it.each([
    ["body", { body: Buffer.from('{"status":"Прието"}\n', "utf8") }],
    ["path", { path: request.path.replace("/example/", "/other/") }],
    ["query order", { path: request.path.replace("tag=%2f&tag=%2F", "tag=%2F&tag=%2f") }],
    ["query value", { path: request.path.replace("tag=%2f", "tag=%20") }],
    ["method", { method: "GET" }],
  ])("rejects a tampered %s", (_, change) => {
    expect(verifyAgentRequest({ ...request, ...change, headers: headersFor() }, "pull", keys, now))
      .toEqual({ ok: false, error: "bad_signature" });
  });

  it.each([-300, 300])("accepts inclusive clock boundary %i", (offset) => {
    expect(verifyAgentRequest({ ...request, headers: headersFor(pull, now + offset) }, "pull", keys, now).ok).toBe(true);
  });

  it.each([[-301, "stale"], [301, "future"]] as const)("rejects an offset of %i seconds", (offset, error) => {
    expect(verifyAgentRequest({ ...request, headers: headersFor(pull, now + offset) }, "pull", keys, now))
      .toEqual({ ok: false, error });
  });

  it.each(["1800000000.0", "1800000000abc", "-1", "01800000000", "1e9", "9007199254740992", "1800000000\n"])(
    "rejects malformed timestamp %j", (timestamp) => {
      const signed = signAgentRequest(request, pull, now);
      const headers = Object.entries({ ...signed, [agentHeaders.timestamp]: timestamp });
      expect(verifyAgentRequest({ ...request, headers }, "pull", keys, now)).toEqual({ ok: false, error: "malformed_timestamp" });
    },
  );

  it.each(Object.values(agentHeaders))("requires header %s", (name) => {
    const headers = headersFor();
    headers.delete(name);
    expect(verifyAgentRequest({ ...request, headers }, "pull", keys, now)).toEqual({ ok: false, error: "missing_header" });
  });

  it("rejects an unknown key without using another secret", () => {
    const headers = headersFor({ ...pull, id: "unknown-id" });
    expect(verifyAgentRequest({ ...request, headers }, "pull", keys, now)).toEqual({ ok: false, error: "unknown_key" });
  });

  it.each(["aa", "A".repeat(64), "z".repeat(64), "a".repeat(65)])("rejects malformed signatures", (signature) => {
    const headers = headersFor();
    headers.set(agentHeaders.signature, signature);
    expect(verifyAgentRequest({ ...request, headers }, "pull", keys, now)).toEqual({ ok: false, error: "bad_signature" });
  });

  it.each([
    [agentHeaders.timestamp, "malformed_timestamp"],
    [agentHeaders.signature, "bad_signature"],
    [agentHeaders.keyId, "unknown_key"],
  ] as const)("rejects duplicate %s headers", (name, error) => {
    const headers = Object.entries(signAgentRequest(request, pull, now));
    headers.push([name.toLowerCase(), headers.find(([header]) => header === name)![1]]);
    expect(verifyAgentRequest({ ...request, headers }, "pull", keys, now)).toEqual({ ok: false, error });
  });

  it("only accepts the previous key while it is configured", () => {
    const signed = { ...request, headers: headersFor(previous) };
    expect(verifyAgentRequest(signed, "pull", keys, now)).toEqual({ ok: true, keyId: previous.id });
    expect(verifyAgentRequest(signed, "pull", { pull: [pull], push: [push] }, now)).toEqual({ ok: false, error: "unknown_key" });
  });

  it.each([
    ["pull", push],
    ["push", pull],
  ] as const)("keeps %s credentials separate even when public key IDs coincide", (direction, wrongKey) => {
    expect(verifyAgentRequest({ ...request, headers: headersFor(wrongKey) }, direction, keys, now))
      .toEqual({ ok: false, error: "bad_signature" });
  });

  it("rejects line breaks in canonical fields", () => {
    expect(() => signAgentRequest({ ...request, path: request.path + "\n" }, pull, now)).toThrow(TypeError);
    expect(verifyAgentRequest({ ...request, method: "POST\n", headers: headersFor() }, "pull", keys, now))
      .toEqual({ ok: false, error: "bad_signature" });
  });
});

describe("shared TypeScript/Python vectors", () => {
  it.each(vectors)("matches the pinned signature for $name", (vector) => {
    const direction = vector.direction as AgentDirection;
    const key: AgentKey = { id: vector.keyId, secret: vector.secret };
    const candidate = { method: vector.method, path: vector.path, body: Buffer.from(vector.bodyHex, "hex") };
    const signed = signAgentRequest(candidate, key, vector.timestamp);
    expect(signed).toEqual({ "X-Timestamp": String(vector.timestamp), "X-Signature": vector.signature, "X-Agent-Key-Id": vector.keyId });
    const currentKey = { id: "rotation-current", secret: "TEST-ONLY-NOT-A-SECRET-ROTATION" };
    const active: AcceptedAgentSecrets = {
      ...keys,
      [direction]: vector.keySlot === "previous" ? [currentKey, key] : [key],
    };
    expect(verifyAgentRequest({ ...candidate, headers: Object.entries(signed) }, direction, active, vector.timestamp))
      .toEqual({ ok: true, keyId: vector.keyId });
  });
});
