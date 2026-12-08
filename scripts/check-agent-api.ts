/**
 * Проверка на адресите на агента срещу работещ локален сайт (docs/AGENT_CONTRACT.md §5–6, M2).
 *
 * Сайтът трябва да върви при разработка със същия файл и същите тестови ключове (стойностите са измислени и се
 * подават само в командата, не се пишат във файл):
 *
 *   INQUIRY_LOCAL_STORE=<файл> AGENT_STATUS_LOCAL_STORE=<файл> M2_AGENT_PULL_KEY_ID=… M2_AGENT_PULL_SECRET=… M2_AGENT_PUSH_KEY_ID=… \
 *   M2_AGENT_PUSH_SECRET=… npx next dev -p 3250
 *   (същите променливи) BASE_URL=http://localhost:3250 npx tsx scripts/check-agent-api.ts
 *
 * Какво прави: слага три измислени запитвания във файла, после праща истински HTTP заявки през целия сайт
 * (proxy.ts): че подписът се проверява върху адреса точно както е пратен (и с необичайно кодиране), че тялото на
 * POST стига непроменено, че неподписана, подправена, повторена и подписана с ключа за изпращане заявка се отказва.
 * Примерът на Python (scripts/agent-reference/inquiries_example.py) се пуска след това срещу същия сайт.
 */
import "./env-d";
import { rmSync } from "node:fs";
import { signAgentRequest, type AgentKey } from "../lib/agent-auth/signing";
import { createLocalAgentStatusStore } from "../lib/agent-status/local-store";
import { createLocalInquiryStore } from "../lib/inquiries/local-store";
import type { NewInquiry } from "../lib/inquiries/store";

const base = process.env.BASE_URL ?? "http://localhost:3250";
const file = process.env.INQUIRY_LOCAL_STORE;
const key = (prefix: string): AgentKey => ({ id: process.env[`${prefix}_KEY_ID`] ?? "", secret: process.env[`${prefix}_SECRET`] ?? "" });
const pull = key("M2_AGENT_PULL");
const push = key("M2_AGENT_PUSH");
const enc = new TextEncoder();
const LIST = "/api/agent/v1/inquiries";
const STATUS = "/api/agent/v1/status";
const statusFile = process.env.AGENT_STATUS_LOCAL_STORE;
const snapshot = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    agentVersion: "1.4.2-check",
    alive: true,
    lastBackupAt: null,
    dailyModelSpend: { amount: 0.5, currency: "USD" },
    errorsSinceLastSnapshot: 0,
    jobs: [{ name: "inquiry_poll", lastRunAt: null, result: "ok" }],
    ...extra,
  });

const sample = (n: number): NewInquiry => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  createdAt: "2026-12-08T09:00:00.000Z",
  updatedAt: "2026-12-08T09:00:00.000Z",
  source: "general",
  locale: "bg",
  sourcePage: "/zapitvane",
  pro: false,
  customer: { name: `Тест ${n}`, phone: "+359885000001", email: "test@primer.test", preferredContact: "any" },
  consent: { given: true, policyVersion: "test", timestamp: "2026-12-08T09:00:00.000Z" },
  items: [{ productCode: "TEST-001", name: "Тестов продукт", verified: true }],
  message: `Тестово съобщение ${n}`,
  status: "new",
  statusHistory: [{ status: "new", at: "2026-12-08T09:00:00.000Z", actor: "site" }],
  agentRefs: {},
  idempotencyKey: `check-agent-${String(n).padStart(8, "0")}`,
});

let offset = 0;
async function call(method: string, target: string, opts: { body?: string; key?: AgentKey; signTarget?: string; signBody?: string; unsigned?: boolean; timestamp?: number } = {}) {
  const body = opts.body ?? "";
  // всяка заявка с друго време, за да не се брои за повторение
  const timestamp = opts.timestamp ?? Math.floor(Date.now() / 1000) - (offset = (offset + 1) % 120);
  const headers: Record<string, string> = opts.unsigned
    ? {}
    : signAgentRequest({ method, path: opts.signTarget ?? target, body: enc.encode(opts.signBody ?? body) }, opts.key ?? pull, timestamp);
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(base + target, { method, headers, ...(body ? { body } : {}), redirect: "manual" });
  let json: Record<string, unknown> = {};
  try {
    json = (await response.json()) as Record<string, unknown>;
  } catch {
    json = { error: "non_json_response" };
  }
  return { status: response.status, json, timestamp };
}

async function main() {
  if (!file) throw new Error("Задайте INQUIRY_LOCAL_STORE (същия файл като на сървъра).");
  if (!pull.id || !pull.secret || !push.id || !push.secret) throw new Error("Задайте тестовите ключове M2_AGENT_PULL_* и M2_AGENT_PUSH_* (същите като на сървъра).");
  if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) throw new Error("Проверката работи само срещу локален сайт.");

  rmSync(file, { force: true });
  const store = createLocalInquiryStore(file);
  for (const n of [1, 2, 3]) await store.create(sample(n));

  let failed = 0;
  const check = (name: string, ok: boolean, detail = "") => {
    if (!ok) failed++;
    console.log(`${ok ? "OK    " : "ГРЕШКА"} ${name}${detail ? `  (${detail})` : ""}`);
  };
  const expectError = async (name: string, promise: ReturnType<typeof call>, status: number, error: string) => {
    const r = await promise;
    check(name, r.status === status && r.json.error === error, `${r.status} ${String(r.json.error)}`);
  };

  const first = await call("GET", `${LIST}?limit=2`);
  const items = (first.json.items ?? []) as { id: string; rev: number }[];
  check("подписан списък: 200, две на страница, има още", first.status === 200 && items.length === 2 && first.json.hasMore === true, String(first.status));
  const second = await call("GET", `${LIST}?limit=2&cursor=${String(first.json.cursor)}`);
  const rest = (second.json.items ?? []) as { id: string }[];
  check("втората страница: останалият запис, без повторение", second.status === 200 && rest.length === 1 && !items.some((i) => i.id === rest[0].id) && second.json.hasMore === false);

  // адресът се подписва точно както се праща: друго, но валидно кодиране на същата стойност трябва да мине,
  // само ако сървърът вижда заявката непроменена
  const encoded = await call("GET", `${LIST}?limit=%32&cursor=%72%31`);
  check("необичайно кодиран адрес минава непроменен до проверката", encoded.status === 200 && (encoded.json.items as unknown[]).length === 2, String(encoded.status));

  await expectError("без подпис → 401 missing_signature", call("GET", LIST, { unsigned: true }), 401, "missing_signature");
  await expectError("старо време → 401 stale_timestamp", call("GET", LIST, { timestamp: Math.floor(Date.now() / 1000) - 400 }), 401, "stale_timestamp");
  await expectError("бъдещо време → 401 future_timestamp", call("GET", LIST, { timestamp: Math.floor(Date.now() / 1000) + 400 }), 401, "future_timestamp");
  await expectError("подправена заявка (query) → 401 invalid_signature", call("GET", `${LIST}?limit=200`, { signTarget: `${LIST}?limit=2` }), 401, "invalid_signature");
  await expectError("ключът за изпращане (push) → 401 invalid_signature", call("GET", LIST, { key: push }), 401, "invalid_signature");

  const statusPath = (n: number) => `${LIST}/${sample(n).id}/status`;
  const seenBody = JSON.stringify({ status: "seen", note: "видяно от проверката" });
  await expectError("подправено тяло → 401 invalid_signature", call("POST", statusPath(1), { body: JSON.stringify({ status: "closed" }), signBody: seenBody }), 401, "invalid_signature");
  await expectError("подправен път → 401 invalid_signature", call("POST", statusPath(2), { body: seenBody, signTarget: statusPath(1) }), 401, "invalid_signature");

  const changed = await call("POST", statusPath(1), { body: seenBody });
  const inquiry = changed.json.inquiry as { status: string; statusHistory: { actor: string; note?: string }[] } | undefined;
  check("смяна на статус с тяло на кирилица: 200, „seen“, в историята е „agent“", changed.status === 200 && inquiry?.status === "seen" && inquiry.statusHistory.at(-1)?.actor === "agent" && inquiry.statusHistory.at(-1)?.note === "видяно от проверката", String(changed.status));
  await expectError("същата заявка втори път → 401 replayed", call("POST", statusPath(1), { body: seenBody, timestamp: changed.timestamp }), 401, "replayed");
  await expectError("прескачане → 409 illegal_transition", call("POST", statusPath(1), { body: JSON.stringify({ status: "converted" }) }), 409, "illegal_transition");
  await expectError("няма такова запитване → 404 not_found", call("POST", statusPath(404), { body: seenBody }), 404, "not_found");
  await expectError("грешен метод → 405", call("PUT", LIST), 405, "method_not_allowed");

  const saved = await createLocalInquiryStore(file).getById(sample(1).id);
  check("записът във файла е променен точно веднъж", saved?.status === "seen" && saved.statusHistory.length === 2);
  const text = JSON.stringify([first.json, second.json, changed.json]);
  check("в отговорите няма цени и служебни полета", !/price|cost|цена|idempotencyKey|consent/i.test(text) && text.includes("untrustedCustomerMessage"));

  // състоянието на агента (§5.5): само с ключа за изпращане, строга схема
  if (!statusFile) check("състояние: зададен е AGENT_STATUS_LOCAL_STORE (същият файл като на сървъра)", false);
  else {
    rmSync(statusFile, { force: true });
    const statusStore = createLocalAgentStatusStore(statusFile);
    await expectError("състояние: без подпис → 401 missing_signature", call("POST", STATUS, { body: snapshot(), unsigned: true }), 401, "missing_signature");
    await expectError("състояние: ключът за теглене → 401 invalid_signature", call("POST", STATUS, { body: snapshot() }), 401, "invalid_signature");
    await expectError("състояние: старо време → 401 stale_timestamp", call("POST", STATUS, { body: snapshot(), key: push, timestamp: Math.floor(Date.now() / 1000) - 400 }), 401, "stale_timestamp");
    await expectError("състояние: подправено тяло → 401 invalid_signature", call("POST", STATUS, { body: snapshot({ alive: false }), signBody: snapshot(), key: push }), 401, "invalid_signature");
    await expectError("състояние: непознато поле → 400 bad_request", call("POST", STATUS, { body: snapshot({ customerName: "Тест" }), key: push }), 400, "bad_request");
    await expectError("състояние: свободен текст като име на задача → 400 bad_request", call("POST", STATUS, { body: snapshot({ jobs: [{ name: "обади се на клиента", lastRunAt: null, result: "ok" }] }), key: push }), 400, "bad_request");
    await expectError("състояние: твърде голямо тяло → 413 too_large", call("POST", STATUS, { body: snapshot({ pad: "x".repeat(9000) }), key: push }), 413, "too_large");
    await expectError("състояние: грешен метод → 405", call("GET", STATUS, { key: push }), 405, "method_not_allowed");
    check("състояние: отказаните снимки не са записани", (await statusStore.latest()) === null);
    const stored = await call("POST", STATUS, { body: snapshot(), key: push });
    const latest = await statusStore.latest();
    check("състояние: подписана снимка → 200 и е записана", stored.status === 200 && stored.json.ok === true && latest?.agentVersion === "1.4.2-check" && latest.keyId === push.id, String(stored.status));
    await expectError("състояние: същата заявка втори път → 401 replayed", call("POST", STATUS, { body: snapshot(), key: push, timestamp: stored.timestamp }), 401, "replayed");
    check("състояние: повторението не е записано втори път", (await statusStore.history()).length === 1);
    rmSync(statusFile, { force: true });
  }

  // връща файла в начално състояние за примера на Python
  rmSync(file, { force: true });
  const fresh = createLocalInquiryStore(file);
  for (const n of [1, 2, 3]) await fresh.create(sample(n));

  console.log(failed ? `\n${failed} проверки не минаха.` : "\nВсички проверки минаха. Файлът е върнат с три нови запитвания.");
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
