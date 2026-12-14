/**
 * Обновяване на цените от стария сайт m2-bg.com (DECISIONS.md № 140): цените на всички продукти освен вратите
 * Barański идват оттам, докато старият сайт съществува. Само четене.
 *
 *   npm run prices:refresh-old-site              проба: само отчет с разликите (нищо не се записва в данните)
 *   npm run prices:refresh-old-site -- --apply   записва новите цени в data/products.json, пази предишните в
 *                                                data/prices/history/<дата>.json и датата в data/prices/version.json;
 *                                                след това: npm run catalog
 *   … -- --offline                               само от днешния кеш (без заявки), за повторен отчет
 *   … -- --limit 5                               проба върху първите 5 категории
 *
 * Как чете, с най-малко заявки: списъците на категориите носят цената и зачеркнатата цена на по 15 продукта на
 * страница (~630 страници вместо ~7 300). Мярката я няма в списъка, затова за всеки продукт с разлика (сменена,
 * нова или махната цена, сменена промоция) и за всеки продукт, който липсва в списъците, се чете и страницата му.
 *
 * Учтивост: най-много 2 заявки наведнъж, пауза след всяка, ясен User-Agent, при 429/5xx изчакване с нарастваща пауза
 * (и Retry-After, ако сайтът го даде). Отговорите се пазят за деня в .scrape-cache/prices/<дата>/, затова прекъснато
 * пускане продължава оттам.
 *
 * Ако на страница с цена липсва „с ДДС“, скриптът спира при --apply: цените на сайта са с ДДС и друго не се записва.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const ORIGIN = "https://m2-bg.com";
const USER_AGENT = "M2-price-refresh/1.0 (M2 Floorings own site migration; office@m2-bg.com)";
const CONCURRENCY = 2;
const DELAY_MS = 400;
const RETRIES = 5;

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const APPLY = flag("--apply");
const OFFLINE = flag("--offline");
/** --archive-missing: продуктите, които ги няма на стария сайт, се записват в data/archived.json (скриват се, не се трият) */
const ARCHIVE = args.includes("--archive-missing");
const LIMIT = value("--limit") ? Number(value("--limit")) : undefined;
const TODAY = value("--date") ?? new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Sofia" });
const CACHE = path.join(".scrape-cache", "prices", TODAY);

interface Price { amount: number; currency: string; unit?: string; from?: boolean }
interface Product {
  id: string; name: string; brand?: string | null; categoryId: string; sourceUrl: string;
  price: Price | null; oldPrice?: Price | null; secondaryPrice?: Price | null; isPromo?: boolean;
}
interface Category { id: string; name: string; sectionId?: string; sourceUrl?: string; parentId?: string | null }
interface Seen { amount: number | null; old: number | null; currency: string | null; vat: boolean }
interface Read extends Seen { unit?: string; secondary?: Price | null; status: number }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const text = (raw: string) => raw.replace(/\s+/gu, " ").trim();
const amountOf = (raw: string): number | null => {
  const found = raw.replace(/\s/gu, "").match(/(\d+(?:[.,]\d+)?)/u);
  const n = found ? Number(found[1].replace(",", ".")) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};
const UNIT_MAP: [RegExp, string][] = [
  [/^кв\.?\s*м\.?$|^м2$|^м²$/iu, "м²"], [/^л\.?\s*м\.?$|^лин\.?\s*м\.?$/iu, "л.м."], [/^бр\.?$/iu, "бр."],
  [/^пак\.?$|^пакет$/iu, "пакет"], [/^к-т\.?$|^компл\.?$|^комплект$/iu, "комплект"], [/^м\.?$/iu, "м"],
  [/^кг\.?$/iu, "кг"], [/^л\.?$/iu, "л"], [/^ролка$/iu, "ролка"],
];
const unitOf = (raw: string) => (raw ? UNIT_MAP.find(([re]) => re.test(raw))?.[1] ?? raw : undefined);

let requests = 0;
let waited = 0;
async function get(url: string): Promise<{ status: number; body: string } | null> {
  const file = path.join(CACHE, `${createHash("sha1").update(url).digest("hex")}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as { status: number; body: string };
  if (OFFLINE) return null;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    let status = 0;
    let body = "";
    let retryAfter = 0;
    try {
      const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(30000) });
      status = response.status;
      retryAfter = Number(response.headers.get("retry-after")) || 0;
      body = status === 200 ? await response.text() : "";
    } catch { status = 0; }
    requests++;
    await sleep(DELAY_MS);
    if (status === 200 || status === 404 || status === 410) {
      const out = { status, body };
      writeFileSync(file, JSON.stringify(out));
      return out;
    }
    // 429, 5xx или мрежова грешка: изчакване с нарастваща пауза
    const pause = Math.max(retryAfter * 1000, 2000 * 2 ** attempt);
    waited += pause;
    await sleep(pause);
  }
  return null;
}

async function pool<T>(items: T[], work: (item: T, index: number) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < items.length) { const index = next++; await work(items[index], index); }
  }));
}

const idOf = (href: string | undefined) => (href ? /\/bg\/item\/(\d+)\//u.exec(href)?.[1] : undefined);

/** Цените от една страница на списък: номер на продукт → цена */
function listingPrices(html: string, into: Map<string, Seen>, where?: (id: string, href: string) => void): string | undefined {
  const $ = cheerio.load(html);
  $(".item-list.main-items .item-cell").each((_, cell) => {
    const id = idOf($(cell).find("h3 a").attr("href") ?? $(cell).find("a").first().attr("href"));
    if (!id) return;
    where?.(id, $(cell).find("h3 a").attr("href") ?? $(cell).find("a").first().attr("href") ?? "");
    const bar = $(cell).find(".price-bar").first();
    const total = bar.find(".total-price").first();
    const barText = text(bar.text());
    const amount = /при запитване/iu.test(barText) ? null : amountOf(total.clone().children().remove().end().text() || total.text());
    const old = amount ? amountOf(bar.find(".line-through").first().text()) : null;
    const cls = total.attr("class") ?? "";
    into.set(id, { amount, old: old && amount && old > amount ? old : null, currency: amount ? (/price-in-EUR/u.test(cls) || /€/u.test(barText) ? "EUR" : /лв/u.test(barText) ? "BGN" : null) : null, vat: /с ДДС/iu.test(barText) });
  });
  return $(".pagination a[rel='next']").attr("href");
}

/** Цената, зачеркнатата цена и мярката от страницата на продукт (същите места като scripts/scrape.ts) */
function productPrice(html: string, status: number): Read {
  const $ = cheerio.load(html);
  // махнат продукт: старият сайт връща началната си страница с отговор 200, без блока на продукта
  if (!$(".item-overview").length) return { amount: null, old: null, currency: null, vat: false, status: 404 };
  const bar = $(".item-overview .shopping .price-bar").first();
  const barText = text(bar.text());
  if (!bar.length || /при запитване/iu.test(barText)) return { amount: null, old: null, currency: null, vat: false, status };
  const total = bar.find(".total-price").first();
  const amount = amountOf(total.text());
  const cls = total.attr("class") ?? "";
  const currency = /price-in-EUR/u.test(cls) || /€|EUR/u.test(barText) ? "EUR" : /лв/u.test(barText) ? "BGN" : null;
  if (!amount || !currency) return { amount: null, old: null, currency: null, vat: false, status };
  const main = bar.children("strong").first().clone();
  main.find(".convert-price-to").remove();
  const unit = unitOf(text(main.text()).split(/с ДДС/iu)[1]?.trim() ?? "");
  const emText = text(bar.find("em").first().text());
  let secondary: Price | null = null;
  if (emText && /€|лв/u.test(emText)) {
    const secAmount = amountOf(emText);
    const secUnit = unitOf(emText.split(/€|лв\.?/u)[1]?.trim() ?? "");
    if (secAmount) secondary = { amount: secAmount, currency: /€/u.test(emText) ? "EUR" : "BGN", ...(secUnit ? { unit: secUnit } : {}) };
  }
  const old = amountOf(bar.find(".line-through").first().text());
  return { amount, old: old && old > amount ? old : null, currency, vat: /с ДДС/iu.test(barText), unit, secondary, status };
}

type Status = "unchanged" | "changed" | "new" | "removed" | "missing" | "archived" | "unread";
/** Продукт, скрит от каталога, защото вече го няма на стария сайт; чете се от build-catalog.ts и redirects.ts */
interface Archived { id: string; name: string; archivedAt: string; reason: string; categoryId: string; seriesSlug?: string; collection?: { brand: string; name: string } }
interface Row {
  id: string; name: string; categoryId: string; status: Status;
  before: { price: Price | null; oldPrice: Price | null };
  after: { price: Price | null; oldPrice: Price | null; secondaryPrice?: Price | null };
  /** само промоцията е различна (зачеркнатата цена) */
  promoOnly?: boolean;
  note?: string;
}

const same = (a: number | null | undefined, b: number | null | undefined) => (a ?? null) === (b ?? null) || (a != null && b != null && Math.abs(a - b) < 0.005);
const money = (price: Price | null) => (price ? `${price.amount.toFixed(2).replace(".", ",")} €${price.unit ? `/${price.unit}` : ""}` : "без цена");

async function main() {
  mkdirSync(CACHE, { recursive: true });
  const products = JSON.parse(readFileSync("data/products.json", "utf8")) as Product[];
  const categories = JSON.parse(readFileSync("data/categories.source.json", "utf8")) as Category[];
  const categoryOf = new Map(categories.map((category) => [category.id, category]));
  // вратите Barański са с цени от портала на производителя (решение № 140) и не се пипат
  const isBaranski = (product: Product) => /bara[nń]ski/iu.test(`${product.brand ?? ""} ${product.name}`);
  const targets = products.filter((product) => !isBaranski(product));
  const numberOf = (product: Product) => /^item-(\d+)$/u.exec(product.id)?.[1] ?? "";
  // архивираните (data/archived.json): вече ги няма на стария сайт, скрити са от каталога и не се питат отново
  const archivedFile = "data/archived.json";
  const archived: Archived[] = existsSync(archivedFile) ? JSON.parse(readFileSync(archivedFile, "utf8")) : [];
  const isArchived = new Set(archived.map((entry) => entry.id));

  // 1. списъците на категориите, в които продуктите са записани
  const wanted = [...new Set(targets.map((product) => product.categoryId))].map((id) => categoryOf.get(id)).filter((category): category is Category => !!category?.sourceUrl);
  const listed = new Map<string, Seen>();
  /** къде е видян всеки продукт: адресът му и категориите, в чиито списъци е (за новите на стария сайт) */
  const seenAt = new Map<string, { path: string; listedIn: Set<string> }>();
  let pages = 0;
  let failedPages = 0;
  await pool(LIMIT ? wanted.slice(0, LIMIT) : wanted, async (category) => {
    let url: string | undefined = category.sourceUrl;
    const visited = new Set<string>();
    while (url && !visited.has(url)) {
      visited.add(url);
      const page = await get(url);
      if (!page || page.status !== 200) { failedPages++; break; }
      pages++;
      const next = listingPrices(page.body, listed, (id, href) => {
        const at = seenAt.get(id) ?? { path: new URL(href, ORIGIN).pathname, listedIn: new Set<string>() };
        at.listedIn.add(category.id.replace(/^cat-/u, ""));
        seenAt.set(id, at);
      });
      url = next ? new URL(next, ORIGIN).href : undefined;
    }
  });
  console.log(`списъци: ${pages} страници, ${listed.size} продукта с прочетена цена, ${failedPages} неуспешни; заявки ${requests}`);

  // 2. кои продукти искат и своята страница: липсват в списъците или цената им е различна
  const inScope = LIMIT ? targets.filter((product) => listed.has(numberOf(product)) ) : targets;
  const differs = (product: Product, seen: Seen) => !same(product.price?.amount, seen.amount) || !same(product.oldPrice?.amount, seen.old);
  const toRead = (LIMIT ? inScope : targets).filter((product) => { const seen = listed.get(numberOf(product)); return !isArchived.has(product.id) && (!seen || differs(product, seen)); });
  const read = new Map<string, Read | null>();
  await pool(toRead, async (product) => {
    const page = await get(product.sourceUrl);
    read.set(product.id, page ? (page.status === 200 ? productPrice(page.body, 200) : { amount: null, old: null, currency: null, vat: false, status: page.status }) : null);
  });
  console.log(`страници на продукти: ${toRead.length} поискани; заявки общо ${requests}; изчакване при отказ ${(waited / 1000).toFixed(0)} s`);

  // 3. сравнение
  const rows: Row[] = [];
  let noVat = 0;
  let foreign = 0;
  for (const product of inScope) {
    const before = { price: product.price ?? null, oldPrice: product.oldPrice ?? null };
    const seen = listed.get(numberOf(product));
    const page = read.get(product.id);
    const row: Row = { id: product.id, name: product.name, categoryId: product.categoryId, status: "unchanged", before, after: { ...before } };
    if (isArchived.has(product.id)) { row.status = "archived"; row.note = "няма го на стария сайт; скрит от каталога (data/archived.json)"; rows.push(row); continue; }
    if (read.has(product.id)) {
      if (!page) { row.status = "unread"; row.note = "страницата не отговори"; rows.push(row); continue; }
      if (page.status !== 200) { row.status = "missing"; row.note = "продуктът вече го няма на стария сайт; цената ни остава, докато не се реши дали да се скрие"; rows.push(row); continue; }
      if (page.amount && !page.vat) { noVat++; row.note = "няма „с ДДС“ до цената"; }
      if (page.amount && page.currency !== "EUR") { foreign++; row.note = `валута ${page.currency}`; row.status = "unread"; rows.push(row); continue; }
      const price: Price | null = page.amount ? { amount: page.amount, currency: "EUR", ...(page.unit ? { unit: page.unit } : {}) } : null;
      row.after = { price, oldPrice: price && page.old ? { ...price, amount: page.old } : null, secondaryPrice: page.secondary ?? null };
    } else if (seen?.amount && !seen.vat) noVat++;
    const a = row.after.price;
    const b = before.price;
    if (!b && a) row.status = "new";
    else if (b && !a) row.status = "removed";
    else if (b && a && (!same(a.amount, b.amount) || (a.unit ?? "") !== (b.unit ?? ""))) row.status = "changed";
    else if (!same(row.after.oldPrice?.amount, before.oldPrice?.amount)) { row.status = "changed"; row.promoOnly = true; }
    rows.push(row);
  }

  // --archive-missing: липсващите на стария сайт се скриват от каталога (не се трият от данните); адресите им водят
  // към колекцията им или към категорията (scripts/redirects.ts)
  if (ARCHIVE) {
    const catalogFile = "data/catalog.json";
    const built = existsSync(catalogFile) ? JSON.parse(readFileSync(catalogFile, "utf8")) as { series: { slug: string; brand?: string | null; collection?: string | null; categoryId: string; variants: { id: string }[] }[] } : { series: [] };
    for (const row of rows.filter((entry) => entry.status === "missing")) {
      const series = built.series.find((entry) => entry.variants.some((variant) => variant.id === row.id));
      archived.push({
        id: row.id, name: row.name, archivedAt: TODAY, reason: series ? "няма го на стария сайт" : "празна страница на стария сайт; не е била в каталога",
        categoryId: series?.categoryId ?? row.categoryId,
        ...(series ? { seriesSlug: series.slug } : {}),
        ...(series?.brand && series.collection ? { collection: { brand: series.brand, name: series.collection } } : {}),
      });
      row.status = "archived";
      row.note = "няма го на стария сайт; скрит от каталога (data/archived.json)";
    }
    archived.sort((x, y) => Number(x.id.replace(/\D/gu, "")) - Number(y.id.replace(/\D/gu, "")));
    writeFileSync(archivedFile, `${JSON.stringify(archived, null, 1)}\n`);
  }

  // продукти в списъците на стария сайт, които ги няма в данните ни (нови там след изтеглянето)
  const known = new Set(products.map(numberOf));
  const unknown = [...listed.keys()].filter((id) => !known.has(id));
  // списъкът за внасяне: npm run scrape -- --offline --add data/review/old-site-new-products.json
  mkdirSync("data/review", { recursive: true });
  writeFileSync("data/review/old-site-new-products.json", `${JSON.stringify(unknown.sort((x, y) => Number(x) - Number(y)).map((id) => ({ oldId: id, path: seenAt.get(id)?.path ?? "", listedIn: [...(seenAt.get(id)?.listedIn ?? [])] })), null, 1)}\n`);

  // 4. отчет
  const STATUSES: Status[] = ["unchanged", "changed", "new", "removed", "missing", "archived", "unread"];
  const label: Record<Status, string> = { unchanged: "без промяна", changed: "сменена", new: "нова цена", removed: "махната цена", missing: "няма страница", archived: "архивиран", unread: "непрочетена" };
  const count = (list: Row[]) => Object.fromEntries(STATUSES.map((status) => [status, list.filter((row) => row.status === status).length])) as Record<Status, number>;
  const total = count(rows);
  const byCategory = new Map<string, Row[]>();
  for (const row of rows) (byCategory.get(row.categoryId) ?? byCategory.set(row.categoryId, []).get(row.categoryId)!).push(row);
  const pct = (row: Row) => (row.before.price && row.after.price ? ((row.after.price.amount / row.before.price.amount - 1) * 100) : 0);
  const changed = rows.filter((row) => row.status === "changed" && !row.promoOnly).sort((x, y) => Math.abs(pct(y)) - Math.abs(pct(x)));
  const units = new Map<string, number>();
  for (const row of rows) if (row.after.price) units.set(row.after.price.unit ?? "(без мярка)", (units.get(row.after.price.unit ?? "(без мярка)") ?? 0) + 1);
  const lines = [
    `# Цените от стария сайт към ${TODAY}`, "",
    `Режим: ${APPLY ? "записано в данните" : "проба (нищо не е записано)"}. Продукти: ${rows.length} (без ${products.length - targets.length} врати Barański).`,
    `Заявки към m2-bg.com: ${requests} (${pages} страници на списъци, ${toRead.length} страници на продукти), най-много ${CONCURRENCY} наведнъж, пауза ${DELAY_MS} ms.`, "",
    "| Състояние | Брой |", "|---|---:|", ...STATUSES.map((status) => `| ${label[status]} | ${total[status]} |`), "",
    `Сменени само по промоцията (зачеркнатата цена): ${rows.filter((row) => row.promoOnly).length}.`,
    `Цени без „с ДДС“ до тях: ${noVat}. Цени в друга валута: ${foreign}.`,
    `Мерки на цените след обновяването: ${[...units].sort((x, y) => y[1] - x[1]).map(([unit, n]) => `${unit} ${n}`).join(", ")}.`,
    `Продукти в промоция (с двете цени): ${rows.filter((row) => row.after.oldPrice).length}.`,
    `Продукти на стария сайт, които липсват в данните ни: ${unknown.length}${unknown.length ? ` (номера: ${unknown.slice(0, 40).join(", ")}${unknown.length > 40 ? ", …" : ""})` : ""}. Цените им не се внасят: за тях е нужно ново изтегляне (\`npm run scrape\`).`, "",
    "## По категории", "", `| Раздел | Категория | Продукти | ${STATUSES.map((status) => label[status]).join(" | ")} |`, `|---|---|---:|${STATUSES.map(() => "---:").join("|")}|`,
    ...[...byCategory].map(([id, list]) => { const c = count(list); const category = categoryOf.get(id); return [`${category?.sectionId ?? ""} ${category?.name ?? id}`, `| ${category?.sectionId ?? ""} | ${category?.name ?? id} | ${list.length} | ${STATUSES.map((status) => c[status]).join(" | ")} |`] as const; })
      .sort(([x], [y]) => x.localeCompare(y, "bg")).map(([, line]) => line), "",
    "## Примери: най-големите промени", "", "| Продукт | Преди | Сега | Промяна |", "|---|---:|---:|---:|",
    ...changed.slice(0, 10).map((row) => `| ${row.name} | ${money(row.before.price)} | ${money(row.after.price)} | ${pct(row) >= 0 ? "+" : ""}${pct(row).toFixed(1).replace(".", ",")}% |`), "",
    "## Нова цена (примери)", "", ...rows.filter((row) => row.status === "new").slice(0, 10).map((row) => `- ${row.name}: ${money(row.after.price)}`), "",
    "## Махната цена (примери)", "", ...rows.filter((row) => row.status === "removed").slice(0, 10).map((row) => `- ${row.name}: беше ${money(row.before.price)}`), "",
    "## Архивирани (няма ги на стария сайт; скрити от каталога, данните им остават)", "", ...rows.filter((row) => row.status === "archived").map((row) => `- ${row.id}: ${row.name} — ${archived.find((entry) => entry.id === row.id)?.reason ?? ""}`), "",
    "## Няма страница (примери)", "", ...rows.filter((row) => row.status === "missing").slice(0, 10).map((row) => `- ${row.name} (${row.note})`), "",
  ];
  mkdirSync("reports", { recursive: true });
  writeFileSync(`reports/prices-refresh-${TODAY}.md`, `${lines.join("\n")}\n`);
  writeFileSync(`reports/prices-refresh-${TODAY}.json`, JSON.stringify(rows.filter((row) => row.status !== "unchanged"), null, 1));
  console.log(STATUSES.map((status) => `${label[status]} ${total[status]}`).join("; "), `| без „с ДДС“ ${noVat} | отчет reports/prices-refresh-${TODAY}.md`);

  if (!APPLY) return;
  if (noVat > 0) throw new Error(`${noVat} цени са без „с ДДС“: нищо не е записано. Вижте отчета.`);
  if (failedPages > 0 || total.unread > 0) throw new Error(`Непрочетени страници (${failedPages} списъка, ${total.unread} продукта): нищо не е записано. Пуснете отново.`);
  // 5. записване: новите цени в данните, предишните в историята, датата във версията
  const touched = rows.filter((row) => row.status === "changed" || row.status === "new" || row.status === "removed");
  const byId = new Map(touched.map((row) => [row.id, row]));
  for (const product of products) {
    const row = byId.get(product.id);
    if (!row) continue;
    product.price = row.after.price;
    if (row.after.oldPrice) product.oldPrice = row.after.oldPrice; else delete product.oldPrice;
    if (row.after.secondaryPrice) product.secondaryPrice = row.after.secondaryPrice; else if (row.after.secondaryPrice === null) delete product.secondaryPrice;
  }
  mkdirSync("data/prices/history", { recursive: true });
  const versionFile = "data/prices/version.json";
  const previous = existsSync(versionFile) ? JSON.parse(readFileSync(versionFile, "utf8")) as { asOf: string; version: number } : null;
  const version = (previous?.version ?? 0) + 1;
  writeFileSync(`data/prices/history/${String(version).padStart(3, "0")}-${TODAY}.json`, `${JSON.stringify({
    version, asOf: TODAY, previousAsOf: previous?.asOf ?? null, source: ORIGIN, counts: total,
    changes: touched.map((row) => ({ id: row.id, status: row.status, before: row.before, after: { price: row.after.price, oldPrice: row.after.oldPrice } })),
  }, null, 1)}\n`);
  writeFileSync(versionFile, `${JSON.stringify({ version, asOf: TODAY, previousAsOf: previous?.asOf ?? null, source: ORIGIN, counts: total }, null, 2)}\n`);
  if (touched.length) writeFileSync("data/products.json", `${JSON.stringify(products, null, 2)}\n`);
  console.log(`записано: версия ${version} към ${TODAY}, ${touched.length} продукта с нова стойност. Следва: npm run catalog`);
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
