/**
 * Проверката на пропуска на Cloudflare Access (`Cf-Access-Jwt-Assertion`), docs/plans/admin-production-plan.md
 * § 1.1 точка 2. Сайтът не вярва на Access наготово:
 *
 * - подпис RS256 (RSASSA-PKCS1-v1_5, SHA-256) с ключ от `https://<екип>.cloudflareaccess.com/cdn-cgi/access/certs`,
 *   избран по `kid`. Ключовете се пазят в паметта и се теглят наново при непознат `kid` (най-често веднъж на минута);
 * - `iss` е точно адресът на екипа, `aud` съдържа етикета на приложението, `exp` е в бъдещето, `nbf` не е в бъдещето
 *   (с толеранс 30 s за часовника).
 *
 * Само Web Crypto: работи в Workers и в Node, без зависимости. Без Next и без "server-only", за да се тества.
 */

export interface AccessClaims {
  iss: string;
  aud: string[];
  exp: number;
  nbf?: number;
  iat?: number;
  sub?: string;
  /** само при вход на човек */
  email?: string;
  /** само при служебен токен: Client ID на токена */
  common_name?: string;
  type?: string;
}

export type VerifyResult =
  | { ok: true; claims: AccessClaims }
  | { ok: false; reason: "malformed" | "alg" | "kid" | "signature" | "iss" | "aud" | "expired" | "not_yet" };

/** Ключовете на екипа по `kid` */
export interface KeySource {
  /** ключът или null; при непознат kid може да ги изтегли наново */
  key(kid: string): Promise<CryptoKey | null>;
}

const LEEWAY_S = 30;
const REFETCH_MIN_MS = 60_000;

/** „m2“, „m2.cloudflareaccess.com“ или „https://m2.cloudflareaccess.com/“ → „https://m2.cloudflareaccess.com“ */
export function teamIssuer(team: string): string | null {
  const t = team.trim().replace(/^https:\/\//, "").replace(/\/+$/, "").toLowerCase();
  const host = t.includes(".") ? t : `${t}.cloudflareaccess.com`;
  return /^[a-z0-9-]+\.cloudflareaccess\.com$/.test(host) ? `https://${host}` : null;
}

const b64urlBytes = (s: string): Uint8Array<ArrayBuffer> => {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const b64urlJson = (s: string): unknown => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

interface Jwk { kid?: string; kty?: string; alg?: string; n?: string; e?: string; use?: string }

/** Ключовете от адреса на екипа, с кеш в паметта; `fetchImpl` се подменя в тестовете */
export function createAccessKeys(issuer: string, fetchImpl: typeof fetch = fetch, now: () => number = Date.now): KeySource {
  let keys = new Map<string, CryptoKey>();
  let fetchedAt = -Infinity;
  let pending: Promise<void> | null = null;

  const load = async () => {
    const res = await fetchImpl(`${issuer}/cdn-cgi/access/certs`, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`access certs: ${res.status}`);
    const body = (await res.json()) as { keys?: Jwk[] };
    const next = new Map<string, CryptoKey>();
    for (const jwk of body.keys ?? []) {
      if (!jwk.kid || jwk.kty !== "RSA" || !jwk.n || !jwk.e) continue;
      const key = await crypto.subtle.importKey("jwk", { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
      next.set(jwk.kid, key);
    }
    keys = next;
    fetchedAt = now();
  };

  return {
    async key(kid) {
      const known = keys.get(kid);
      if (known) return known;
      if (now() - fetchedAt < REFETCH_MIN_MS) return null;
      pending ??= load().finally(() => (pending = null));
      try {
        await pending;
      } catch {
        return null;
      }
      return keys.get(kid) ?? null;
    },
  };
}

export async function verifyAccessJwt(token: string, opts: { issuer: string; aud: string; keys: KeySource; now?: number }): Promise<VerifyResult> {
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) return { ok: false, reason: "malformed" };
  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = b64urlJson(parts[0]) as typeof header;
    payload = b64urlJson(parts[1]) as typeof payload;
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (!header || typeof header !== "object" || !payload || typeof payload !== "object") return { ok: false, reason: "malformed" };
  if (header.alg !== "RS256") return { ok: false, reason: "alg" };
  if (typeof header.kid !== "string" || !header.kid) return { ok: false, reason: "kid" };
  const key = await opts.keys.key(header.kid);
  if (!key) return { ok: false, reason: "kid" };
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(parts[2]), signed);
  if (!valid) return { ok: false, reason: "signature" };

  if (payload.iss !== opts.issuer) return { ok: false, reason: "iss" };
  const aud = typeof payload.aud === "string" ? [payload.aud] : Array.isArray(payload.aud) ? payload.aud.filter((a): a is string => typeof a === "string") : [];
  if (!aud.includes(opts.aud)) return { ok: false, reason: "aud" };
  const nowS = Math.floor((opts.now ?? Date.now()) / 1000);
  if (typeof payload.exp !== "number" || payload.exp + LEEWAY_S <= nowS) return { ok: false, reason: "expired" };
  if (payload.nbf !== undefined && (typeof payload.nbf !== "number" || payload.nbf - LEEWAY_S > nowS)) return { ok: false, reason: "not_yet" };

  const str = (k: string) => (typeof payload[k] === "string" ? (payload[k] as string) : undefined);
  return {
    ok: true,
    claims: {
      iss: opts.issuer,
      aud,
      exp: payload.exp,
      nbf: typeof payload.nbf === "number" ? payload.nbf : undefined,
      iat: typeof payload.iat === "number" ? payload.iat : undefined,
      sub: str("sub"),
      email: str("email"),
      common_name: str("common_name"),
      type: str("type"),
    },
  };
}
