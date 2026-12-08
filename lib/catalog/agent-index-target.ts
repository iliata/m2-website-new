import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const agentCatalogIndexPath = "/api/agent/v1/catalog/index";
export const originalTargetHeader = "x-m2-internal-catalog-target";

// Instrumentation and the route are bundled separately and share only this process.
const signingKeySlot = Symbol.for("m2.agent-catalog.ingress-key");
const runtime = globalThis as typeof globalThis & { [signingKeySlot]?: Buffer };

function targetDigest(target: string, key: Buffer) {
  return createHmac("sha256", key).update(target).digest();
}

export function sealOriginalTarget(target: string): string {
  const key = runtime[signingKeySlot] ??= randomBytes(32);
  return `${targetDigest(target, key).toString("hex")}:${target}`;
}

export function readOriginalTarget(value: string | null): string {
  const key = runtime[signingKeySlot];
  if (!key || !value || !/^[0-9a-f]{64}:/.test(value)) return "";
  const target = value.slice(65);
  const received = Buffer.from(value.slice(0, 64), "hex");
  return timingSafeEqual(received, targetDigest(target, key)) ? target : "";
}
