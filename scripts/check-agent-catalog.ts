/**
 * Проверка на каталожния индекс за агента срещу работещ локален сайт (docs/AGENT_CONTRACT.md §5.7, M3).
 *
 * Сайтът трябва да върви при разработка със същите тестови ключове като за scripts/check-agent-api.ts (стойностите са
 * измислени и се подават само в командата) и с адреса за каталога:
 *
 *   M2_AGENT_PULL_KEY_ID=… M2_AGENT_PULL_SECRET=… M2_AGENT_PUSH_KEY_ID=… M2_AGENT_PUSH_SECRET=… \
 *   M2_AGENT_CATALOG_ORIGIN=http://localhost:3250 npx next dev -p 3250
 *   (същите променливи) BASE_URL=http://localhost:3250 npx tsx --conditions=react-server scripts/check-agent-catalog.ts
 *
 * Какво прави: праща истински HTTP заявки през целия сайт (proxy.ts). Неподписана, подправена, повторена и подписана
 * с ключа за изпращане заявка се отказва с кодовете от договора; подписана заявка връща 200, после 304 със същия
 * ETag; страниците по курсор дават целия индекс. После скрива една серия през панела („Публикувай“) и проверява, че
 * агентът получава нов ETag и скрити редове, а старият курсор е изтекъл. Накрая връща серията и данните на панела.
 */
import "./env-d";
import { spawnSync } from "node:child_process";
import type { Page } from "playwright";
import { signAgentRequest, type AgentKey } from "../lib/agent-auth/signing";
import { sourceCatalog } from "../lib/catalog";

const base = process.env.BASE_URL ?? "http://localhost:3250";
const key = (prefix: string): AgentKey => ({ id: process.env[`${prefix}_KEY_ID`] ?? "", secret: process.env[`${prefix}_SECRET`] ?? "" });
const pull = key("M2_AGENT_PULL");
const push = key("M2_AGENT_PUSH");
const INDEX = "/api/agent/v1/catalog/index";
const empty = new Uint8Array();

const results: [string, boolean][] = [];
const check = (name: string, ok: boolean, info?: string) => {
  results.push([name, ok]);
  console.log(`${ok ? "OK  " : "FAIL"}  ${name}${info ? `  (${info})` : ""}`);
};

// всяка заявка е с друго време: еднакъв подпис в същата секунда е повторение (договор §6)
const started = Math.floor(Date.now() / 1000);
let used = 0;
const sign = (target: string, by: AgentKey = pull) => signAgentRequest({ method: "GET", path: target, body: empty }, by, started - used++);

interface Item { code: string; legacyElem: string | null; name: string; canonicalUrl: string; categoryPath: string[]; series: string; visibility: string }
interface Body { items: Item[]; total: number; nextCursor: string | null; error?: string; fields?: Record<string, string> }

async function send(target: string, headers: Record<string, string>, method = "GET") {
  const t0 = performance.now();
  const reply = await fetch(base + target, { method, headers, redirect: "manual" });
  const text = await reply.text();
  let json: Body | null = null;
  try {
    json = text ? (JSON.parse(text) as Body) : null;
  } catch { /* не е JSON */ }
  return { status: reply.status, headers: reply.headers, text, json, ms: Math.round(performance.now() - t0) };
}
const get = (target: string, extra: Record<string, string> = {}) => send(target, { ...sign(target), ...extra });

function seed() {
  const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=react-server", "scripts/admin-seed.ts"], { stdio: "pipe", encoding: "utf8" });
  if (r.status !== 0) throw new Error(`admin:seed: ${r.stderr}`);
}

/** Слага или маха „Показва се на сайта“ на серията и публикува: същият път като на редактора в панела */
async function publishVisible(page: Page, slug: string, visible: boolean) {
  await page.goto(`${base}/admin/katalog/serii/${slug}`, { waitUntil: "networkidle" });
  await page.locator('input[name="visible"]').setChecked(visible);
  await page.locator('[aria-labelledby="h-site"] button[type=submit]').click();
  await page.locator("[data-draft]").waitFor();
  // страницата се отваря наново: съобщението „записано“ от черновата да не се сбърка с това от публикуването
  await page.goto(`${base}/admin/katalog/serii/${slug}`, { waitUntil: "networkidle" });
  await page.locator("[data-draft] .ad-btn-primary").click();
  await page.locator(".ad-saved").waitFor();
  await page.locator("[data-draft]").waitFor({ state: "detached" });
}

async function main() {
  if (!pull.id || !pull.secret || !push.id || !push.secret) throw new Error("Липсват тестовите ключове в средата (виж началото на файла).");
  seed();

  // 1. откази преди подписа и по подписа
  const unsigned = await send(INDEX, {});
  check("неподписана заявка: 401 missing_signature", unsigned.status === 401 && unsigned.json?.error === "missing_signature", `${unsigned.status} ${unsigned.json?.error}`);
  check("отказът не се пази: Cache-Control no-store", unsigned.headers.get("cache-control") === "no-store");
  const tampered = await send(`${INDEX}?limit=2`, sign(`${INDEX}?limit=1`));
  check("подправена заявка (друг limit от подписания): 401 invalid_signature", tampered.status === 401 && tampered.json?.error === "invalid_signature", `${tampered.status} ${tampered.json?.error}`);
  const escaped = await send(`${INDEX}?limit=%31`, sign(`${INDEX}?limit=1`));
  check("същата заявка с друго кодиране от подписаното: 401 invalid_signature", escaped.status === 401 && escaped.json?.error === "invalid_signature", `${escaped.status} ${escaped.json?.error}`);
  const forged = await send(INDEX, { ...sign(INDEX), "X-Signature": "0".repeat(64) });
  check("грешен подпис: 401 invalid_signature", forged.status === 401 && forged.json?.error === "invalid_signature", `${forged.status} ${forged.json?.error}`);
  const pushed = await send(INDEX, sign(INDEX, push));
  check("ключът за изпращане не важи: 401 invalid_signature", pushed.status === 401 && pushed.json?.error === "invalid_signature", `${pushed.status} ${pushed.json?.error}`);
  const stale = await send(INDEX, signAgentRequest({ method: "GET", path: INDEX, body: empty }, pull, started - 400));
  check("старо време: 401 stale_timestamp", stale.status === 401 && stale.json?.error === "stale_timestamp", `${stale.status} ${stale.json?.error}`);
  const post = await send(INDEX, {}, "POST");
  check("POST: 405 method_not_allowed, Allow: GET", post.status === 405 && post.json?.error === "method_not_allowed" && post.headers.get("allow") === "GET", `${post.status}`);

  // 2. подписана заявка: 200, после повторение, после 304
  const headers = sign(INDEX);
  const first = await send(INDEX, headers);
  const etag = first.headers.get("etag") ?? "";
  const body = first.json;
  check("подписана заявка: 200 с ETag", first.status === 200 && /^W\/"[0-9a-f]{64}"$/.test(etag), `${first.status}, ${first.ms} ms, ${first.text.length} знака`);
  check("успешният отговор: Cache-Control private, no-cache", first.headers.get("cache-control") === "private, no-cache");
  const items = body?.items ?? [];
  check("целият индекс наведнъж: total = броя на редовете, nextCursor е null", !!body && body.total === items.length && items.length > 0 && body.nextCursor === null, `${items.length}`);
  const wanted = ["canonicalUrl", "categoryPath", "code", "legacyElem", "name", "series", "visibility"].join();
  check("всеки ред има точно седемте полета от договора", items.every((i) => Object.keys(i).sort().join() === wanted));
  check("legacyElem е низ от цифри или null (не число)", items.every((i) => i.legacyElem === null || (typeof i.legacyElem === "string" && /^[1-9][0-9]*$/.test(i.legacyElem))), `${items.filter((i) => i.legacyElem !== null).length} със старо id`);
  check("кодовете са подредени и без повторения", items.every((i, n) => n === 0 || items[n - 1].code < i.code));
  check("адресите са пълни и започват с адреса на сайта", items.every((i) => i.canonicalUrl.startsWith(`${base}/`)));
  check("няма цени и наличности в отговора", !/"(price|priceFrom|oldPrice|availability|stock)"/.test(first.text));

  const again = await send(INDEX, headers);
  check("същата подписана заявка втори път: 401 replayed", again.status === 401 && again.json?.error === "replayed", `${again.status} ${again.json?.error}`);
  const replayedConditional = await send(INDEX, { ...headers, "If-None-Match": etag });
  check("и като условна заявка старият подпис не минава: 401 replayed", replayedConditional.status === 401 && replayedConditional.json?.error === "replayed");

  const conditional = await get(INDEX, { "If-None-Match": etag });
  check("нов подпис с If-None-Match: 304 без тяло и със същия ETag", conditional.status === 304 && conditional.text === "" && conditional.headers.get("etag") === etag, `${conditional.status}, ${conditional.ms} ms`);
  const unsignedConditional = await send(INDEX, { "If-None-Match": etag });
  check("условна заявка без подпис: 401", unsignedConditional.status === 401);
  const cached = await get(INDEX);
  check("втората пълна заявка идва от кеша със същия ETag", cached.status === 200 && cached.headers.get("etag") === etag, `${cached.ms} ms срещу ${first.ms} ms първия път`);

  // 3. страници по курсор
  const collected: Item[] = [];
  let cursor: string | null = null;
  let firstCursor = "";
  let pages = 0;
  do {
    const target: string = cursor ? `${INDEX}?limit=1000&cursor=${cursor}` : `${INDEX}?limit=1000`;
    const page = await get(target);
    if (page.status !== 200 || !page.json) break;
    collected.push(...page.json.items);
    cursor = page.json.nextCursor;
    if (!firstCursor && cursor) firstCursor = cursor;
    pages += 1;
  } while (cursor && pages < 50);
  check("страниците по 1000 дават целия индекс в същия ред", collected.length === items.length && collected.every((i, n) => i.code === items[n].code), `${pages} страници`);
  for (const query of ["limit=0", "limit=1001", "limit=2&limit=3", "cursor=abc", "other=1"]) {
    const bad = await get(`${INDEX}?${query}`);
    check(`грешна заявка ?${query}: 400 bad_request, fields.query`, bad.status === 400 && bad.json?.error === "bad_request" && bad.json.fields?.query === "invalid", `${bad.status}`);
  }
  const garbled = await get(`${INDEX}?limit=5&cursor=AAAA`);
  check("чужд курсор: 400 bad_request, fields.cursor = invalid", garbled.status === 400 && garbled.json?.fields?.cursor === "invalid");

  // 4. „Публикувай“ в панела сменя индекса
  const all = await sourceCatalog.listSeries();
  const codes = new Map(items.map((i) => [i.code, i]));
  const hiddenBefore = items.filter((i) => i.visibility === "hidden").length;
  const series = all.find((s) => s.variants.length > 1 && s.variants.every((v) => codes.get(v.code)?.visibility === "public"));
  if (!series) throw new Error("Няма подходяща серия за проверката на публикуването.");
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
    await ctx.addCookies([{ name: "m2_admin_dev", value: "u-editor", url: base }]);
    const page = await ctx.newPage();

    await publishVisible(page, series.slug, false);
    const after = await get(INDEX);
    const newTag = after.headers.get("etag") ?? "";
    check("след „Публикувай“ (скрита серия): нов ETag", after.status === 200 && !!newTag && newTag !== etag);
    const hidden = new Map((after.json?.items ?? []).map((i) => [i.code, i.visibility]));
    check("вариантите на скритата серия са „hidden“ в индекса, останалите не са пипнати", series.variants.every((v) => hidden.get(v.code) === "hidden")
      && (after.json?.items ?? []).filter((i) => i.visibility === "hidden").length === hiddenBefore + series.variants.length, `${series.variants.length} варианта, ${hiddenBefore} скрити преди`);
    const oldTag = await get(INDEX, { "If-None-Match": etag });
    check("старият ETag вече не важи: 200 с новия", oldTag.status === 200 && oldTag.headers.get("etag") === newTag);
    const expired = await get(`${INDEX}?limit=1000&cursor=${firstCursor}`);
    check("курсор отпреди публикуването: 400 bad_request, fields.cursor = expired", !!firstCursor && expired.status === 400 && expired.json?.error === "bad_request" && expired.json.fields?.cursor === "expired", `${expired.status}`);

    await publishVisible(page, series.slug, true);
    const restored = await get(INDEX);
    check("серията е върната: индексът и ETag са както в началото", restored.status === 200 && restored.headers.get("etag") === etag);
  } finally {
    await browser.close();
    seed();
  }

  const failed = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failed.length}/${results.length} минаха`);
  if (failed.length) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
