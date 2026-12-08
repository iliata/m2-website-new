import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const agentHeaders = {
  timestamp: "X-Timestamp",
  signature: "X-Signature",
  keyId: "X-Agent-Key-Id",
} as const;

export const agentClockSkewSeconds = 300;

export type AgentDirection = "pull" | "push";
export type AgentKey = Readonly<{ id: string; secret: string }>;
export type AcceptedAgentSecrets = Readonly<Record<AgentDirection, readonly [AgentKey, AgentKey?]>>;

export type AgentAuthError =
  | "missing_header"
  | "malformed_timestamp"
  | "stale"
  | "future"
  | "unknown_key"
  | "bad_signature";

export type AgentAuthResult = { ok: true; keyId: string } | { ok: false; error: AgentAuthError };

type RequestBytes = Readonly<{ method: string; path: string; body: Uint8Array }>;
type HeaderPairs = Iterable<readonly [name: string, value: string]>;
type SigningHeaders = Record<(typeof agentHeaders)[keyof typeof agentHeaders], string>;

const unixSeconds = (value: number) => Number.isSafeInteger(value) && value >= 0;
const httpMethod = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
// Sign the origin-form request target verbatim, including an optional query.
const requestTarget = /^\/[!-~]*$/;
const digest = /^[0-9a-f]{64}$/;
const timestampDigits = /^(0|[1-9][0-9]{0,15})$/;
export const isAgentKeyId = (id: string) => /^[A-Za-z0-9._-]{1,64}$/.test(id) && !/\s/.test(id);

function validRequestTarget({ method, path }: RequestBytes) {
  // The explicit whitespace guard also rejects a final newline before JavaScript's $.
  return httpMethod.test(method) && !/\s/.test(method) && requestTarget.test(path) && !/[#\s]/.test(path);
}

function signatureFor(request: RequestBytes, timestamp: string, secret: string) {
  const bodyHash = createHash("sha256").update(request.body).digest("hex");
  return createHmac("sha256", secret)
    .update([request.method.toUpperCase(), request.path, timestamp, bodyHash].join("\n"), "utf8")
    .digest();
}

export function signAgentRequest(request: RequestBytes, key: AgentKey, timestamp: number): SigningHeaders {
  if (!unixSeconds(timestamp)) throw new RangeError("Invalid Unix timestamp");
  if (!validRequestTarget(request)) throw new TypeError("Invalid method or request target");
  if (!isAgentKeyId(key.id) || !key.secret.trim()) throw new TypeError("Invalid signing key configuration");

  const seconds = String(timestamp);
  return {
    [agentHeaders.timestamp]: seconds,
    [agentHeaders.signature]: signatureFor(request, seconds, key.secret).toString("hex"),
    [agentHeaders.keyId]: key.id,
  };
}

function readSigningHeaders(headers: HeaderPairs) {
  const values = new Map<string, string>();
  const names = Object.values(agentHeaders).map((name) => name.toLowerCase());
  for (const [name, value] of headers) {
    const lower = name.toLowerCase();
    if (!names.includes(lower)) continue;
    const previous = values.get(lower);
    // Keep duplicates invalid, including when Headers has already combined them.
    values.set(lower, previous === undefined ? value : `${previous},${value}`);
  }
  return {
    timestamp: values.get(agentHeaders.timestamp.toLowerCase()),
    signature: values.get(agentHeaders.signature.toLowerCase()),
    keyId: values.get(agentHeaders.keyId.toLowerCase()),
  };
}

export function verifyAgentRequest(
  request: RequestBytes & { headers: HeaderPairs },
  direction: AgentDirection,
  accepted: AcceptedAgentSecrets,
  now: number,
): AgentAuthResult {
  if (!unixSeconds(now)) throw new RangeError("Invalid verification clock");

  const { timestamp, signature, keyId } = readSigningHeaders(request.headers);
  if (!timestamp || !signature || !keyId) return { ok: false, error: "missing_header" };
  const seconds = Number(timestamp);
  if (!timestampDigits.test(timestamp) || !unixSeconds(seconds) || String(seconds) !== timestamp) {
    return { ok: false, error: "malformed_timestamp" };
  }
  if (now - seconds > agentClockSkewSeconds) return { ok: false, error: "stale" };
  if (seconds - now > agentClockSkewSeconds) return { ok: false, error: "future" };

  const key = isAgentKeyId(keyId) ? accepted[direction].find((candidate) => candidate?.id === keyId) : undefined;
  if (!key?.secret.trim()) return { ok: false, error: "unknown_key" };
  if (!validRequestTarget(request) || signature.length !== 64 || !digest.test(signature)) return { ok: false, error: "bad_signature" };

  const received = Buffer.from(signature, "hex");
  const expected = signatureFor(request, timestamp, key.secret);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return { ok: false, error: "bad_signature" };
  }
  return { ok: true, keyId };
}
