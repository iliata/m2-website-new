/**
 * Сваля от сайтовете на ПРОИЗВОДИТЕЛИТЕ снимка на лицето (мострата) на точно определен продукт: плочки и стенни
 * пана, за които името в нашите данни назовава еднозначно декора/цвета. Никога „най-близкото“: няма ли точно
 * съвпадение по име (и код на декора, където има), продуктът се пропуска.
 *
 *   node --use-system-ca scripts/visualizer/fetch-maker-images.mjs            всички марки (продължава от кеша)
 *   node --use-system-ca scripts/visualizer/fetch-maker-images.mjs kronospan  само една марка
 *   node --use-system-ca scripts/visualizer/fetch-maker-images.mjs get <марка> <адрес>   една страница в кеша (за проучване)
 *
 * Вежливо: най-много една заявка на 1,5 s към един сайт, една по една, общ User-Agent без лични данни,
 * спазва се robots.txt, най-много 600 заявки към сайт. Всеки отговор се пази в D:/dev-cache/maker-images/<марка>/
 * и не се тегли втори път. Нищо от свалените файлове не се изпълнява.
 *
 * Изход: D:/dev-cache/maker-images/candidates.json (всички намерени съвпадения, със свалените снимки).
 * Кои от тях влизат в data/visualizer/maker-images.json се решава след проверката (scripts/visualizer/tryable.ts)
 * и след преглед с очи; отхвърлените при прегледа са в REJECTED долу.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const CACHE = "D:/dev-cache/maker-images";
const UA = "Mozilla/5.0 (compatible; catalog-image-fetch)";
const GAP_MS = 1500, HOST_CAP = 600;

mkdirSync(CACHE, { recursive: true });
/** Състоянието е по сайт (последна заявка и брой), във файл: важи и между отделните пускания */
const stateFile = (host) => path.join(CACHE, `state-${host}.json`);
const state = { last: {}, count: {} };
const load = (host) => {
  if (host in state.count || !existsSync(stateFile(host))) return;
  const s = JSON.parse(readFileSync(stateFile(host), "utf8"));
  state.last[host] = s.last;
  state.count[host] = s.count;
};
const save = (host) => writeFileSync(stateFile(host), JSON.stringify({ last: state.last[host], count: state.count[host] }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => createHash("sha1").update(s).digest("hex").slice(0, 16);

/** Една вежлива заявка: изчаква 1,5 s от предишната към същия сайт и брои заявките */
async function polite(url, init = {}) {
  const host = new URL(url).host;
  load(host);
  if ((state.count[host] ?? 0) >= HOST_CAP) throw new Error(`лимит от ${HOST_CAP} заявки към ${host}`);
  const wait = (state.last[host] ?? 0) + GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  state.count[host] = (state.count[host] ?? 0) + 1;
  state.last[host] = Date.now();
  save(host);
  try {
    return await fetch(url, { ...init, headers: { "User-Agent": UA, Accept: "*/*", ...(init.headers ?? {}) }, redirect: "follow", signal: AbortSignal.timeout(40000) });
  } finally {
    state.last[host] = Date.now();
    save(host);
  }
}

const robotsCache = new Map();
/**
 * Правилата от robots.txt (Disallow/Allow, най-дългото съвпадение печели): групата за „*“ и всяка група, насочена
 * към агентите на Claude/Anthropic. Ако сайтът не иска такива агенти, не го заобикаляме с общия User-Agent.
 */
const mine = (agent) => agent === "*" || /claude|anthropic/i.test(agent);
async function robots(origin, brand) {
  if (robotsCache.has(origin)) return robotsCache.get(origin);
  const file = path.join(CACHE, brand, `robots-${new URL(origin).host}.txt`);
  let text;
  if (existsSync(file)) text = readFileSync(file, "utf8");
  else {
    try {
      const res = await polite(`${origin}/robots.txt`);
      text = res.ok ? await res.text() : "";
    } catch { text = ""; }
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  const rules = [];
  let applies = false, lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), value = m[2].trim();
    if (key === "user-agent") {
      applies = lastWasAgent ? applies || mine(value) : mine(value);
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (applies && (key === "disallow" || key === "allow") && value) rules.push({ allow: key === "allow", value });
  }
  robotsCache.set(origin, rules);
  return rules;
}

const ruleRe = (v) => new RegExp("^" + v.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
export async function allowed(url, brand) {
  const u = new URL(url);
  const rules = await robots(u.origin, brand);
  let best = null;
  for (const r of rules) if (ruleRe(r.value).test(u.pathname + u.search) && (!best || r.value.length > best.value.length || (r.value.length === best.value.length && r.allow))) best = r;
  return !best || best.allow;
}

/** Страница или JSON от кеша; ако я няма, се тегли (вежливо) и се записва. Връща текста или null. */
export async function page(brand, url, init) {
  const dir = path.join(CACHE, brand, "pages");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${hash(url + (init?.body ?? ""))}.txt`);
  if (existsSync(file)) return readFileSync(file, "utf8");
  if (existsSync(`${file}.miss`)) return null;
  if (!(await allowed(url, brand))) { console.log(`robots.txt забранява: ${url}`); return null; }
  try {
    const res = await polite(url, init);
    if (!res.ok) { writeFileSync(`${file}.miss`, `${res.status} ${url}`); return null; }
    const text = await res.text();
    writeFileSync(file, text);
    writeFileSync(path.join(dir, "index.tsv"), `${path.basename(file)}\t${url}\n`, { flag: "a" });
    return text;
  } catch (error) {
    console.log(`неуспешно: ${url} (${error.message})`);
    return null;
  }
}

/** Снимка в кеша: D:/dev-cache/maker-images/<марка>/<име>. Връща относителното име или null. */
export async function image(brand, url, name) {
  const rel = `${brand}/${name}`;
  const file = path.join(CACHE, rel);
  if (existsSync(file)) return rel;
  if (existsSync(`${file}.miss`)) return null;
  if (!(await allowed(url, brand))) { console.log(`robots.txt забранява: ${url}`); return null; }
  try {
    const res = await polite(url);
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\//.test(type)) { writeFileSync(`${file}.miss`, `${res.status} ${type} ${url}`); return null; }
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    return rel;
  } catch (error) {
    console.log(`неуспешно: ${url} (${error.message})`);
    return null;
  }
}

/** Нашите плочки и стенни пана (data/catalog.json), с корена на категорията */
export function ours() {
  const { series } = JSON.parse(readFileSync("data/catalog.json", "utf8"));
  const cats = JSON.parse(readFileSync("data/categories.json", "utf8"));
  const byId = new Map(cats.map((c) => [c.id, c]));
  const root = (id) => { let c = byId.get(id); while (c?.parentId) c = byId.get(c.parentId); return c?.id; };
  const out = [];
  for (const s of series) {
    const r = root(s.categoryId);
    const kind = r === "cat-106" ? "tile" : r === "cat-62" ? "panel" : null;
    if (!kind) continue;
    for (const v of s.variants) out.push({ kind, brand: s.brand ?? "", collection: s.collection ?? "", colours: s.attributes?.["Цвят"] ?? "", id: v.id, name: v.name || s.name });
  }
  return out;
}

export const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Марка → функция, която връща [{ id, file, source, page, brand, matched }] */
export const ADAPTERS = {};

/**
 * Kronospan Rocko SPC (kronospan.com): списъкът с декорите на колекцията идва от същата заявка, която прави
 * страницата „Decors → Rocko SPC Wall Panels“. Съвпадение = кодът на декора (K024, R161…; старите четирицифрени
 * 0564, 0190 са K564, K190) И името на декора, което трябва да се съдържа в нашето име. И двете, не едното.
 */
ADAPTERS.kronospan = async (list) => {
  const brand = "kronospan", base = "https://kronospan.com";
  const LIST = `${base}/en_EN/decors/by_collection/krono-original/rocko-tiles/?c=125`;
  const json = await page(brand, `${base}/en_EN/ajax/decors/get_decors`, {
    method: "POST", body: JSON.stringify({ collection_id: 125 }), headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
  });
  if (!json) return [];
  const decors = JSON.parse(json).map((d) => {
    const m = String(d.decor_number).match(/^([A-Z])0*(\d+)([A-Z]?)$/);
    return m ? { number: d.decor_number, letter: m[1], digits: m[2], title: d.decor_title, url: d.decor_url, thumb: d.decor_image } : null;
  }).filter(Boolean);
  const out = [];
  for (const o of list) {
    if (o.kind !== "panel" || !/kronospan/i.test(o.brand)) continue;
    // в някои от имената „К“ в ROCKO е на кирилица
    const name = norm(o.name.replace(/К/g, "K"));
    const m = name.match(/ ([kr]?)0*(\d{2,4})$/);
    if (!m) continue;
    const hits = decors.filter((d) => d.digits === m[2] && d.letter === (m[1] || "k").toUpperCase() && ` ${name} `.includes(` ${norm(d.title)} `));
    if (hits.length !== 1) continue;
    const d = hits[0];
    const url = `${base}/en_EN${d.url}`;
    const html = await page(brand, url);
    // страницата на декора понякога връща грешка 500: тогава адресът на голямата снимка се извежда от малката в
    // списъка (същият файл, същата схема на адресите), а за страница се записва списъкът на колекцията
    const src = html?.match(new RegExp(`/public/thumbs/960x0/decors/[^"' ]*/${d.number}_960x0_fit_[a-z0-9]+\\.jpg`))?.[0]
      ?? (html ? null : d.thumb?.replace("/thumbs/350x350/", "/thumbs/960x0/").replace("_350x350_crop_", "_960x0_fit_"));
    if (!src || !src.includes("/thumbs/960x0/")) continue;
    const file = await image(brand, base + src, `${d.number}.jpg`);
    if (file) out.push({ id: o.id, file, source: base + src, page: html ? url : LIST, brand: "Kronospan", matched: `Rocko SPC Wall Panels ${d.number} ${d.title}` });
  }
  return out;
};

/**
 * Love Tiles (lovetiles.com): страницата на колекцията изброява основните плочки по цвят („Native Dark Beige“).
 * Съвпадение = колекцията + цветът от нашето име, дума по дума. Имена без цвят („LOVE TILES LIGHT 60/60“) и
 * имена с финиш, който го няма в името на производителя („TOUCH“), не съвпадат и се пропускат.
 */
ADAPTERS.lovetiles = async (list) => {
  const brand = "lovetiles", base = "https://lovetiles.com";
  const out = [];
  for (const o of list) {
    if (o.kind !== "tile" || !/love/i.test(o.brand) || !o.collection) continue;
    const coll = norm(o.collection);
    const rest = norm(o.name.replace(/\d+(?:[.,]\d+)?\s*\/\s*\d+(?:[.,]\d+)?.*$/, "")).replace(/^love (ceramic tiles|ceramic|tiles) /, "");
    if (!rest.startsWith(`${coll} `)) continue;
    // „matt“ и „ret.“ (ректифицирана) не са част от името на цвета при производителя
    const colour = rest.slice(coll.length + 1).replace(/\b(matt|ret)\b/g, " ").replace(/\s+/g, " ").trim();
    if (!colour) continue;
    const url = `${base}/en/products/${coll.replace(/ /g, "-")}/base`;
    const html = await page(brand, url);
    if (!html) continue;
    const hits = [...html.matchAll(/<button title="([^"]*)" class="goto" data-type="base"[^>]*>\s*<picture>\s*<img[^>]*src="https:\/\/lovetiles\.com\/media\/resized\/([^"]+)-200\.(jpg|png)"/g)]
      .filter((m) => norm(m[1]) === `${coll} ${colour}`);
    if (hits.length !== 1) continue;
    const source = `${base}/media/${hits[0][2]}.${hits[0][3]}`;
    if (!html.includes(source)) continue;
    const file = await image(brand, source, `${hits[0][2]}.${hits[0][3]}`);
    if (file) out.push({ id: o.id, file, source, page: url, brand: "Love Tiles", matched: hits[0][1].trim() });
  }
  return out;
};

/**
 * Прегледани с очи (вариант → какво се вижда на снимката). САМО те влизат в data/visualizer/maker-images.json:
 * ново съвпадение не стига до сайта, преди някой да е видял снимката (без надписи, лога, водни знаци, линийки,
 * кръгчета с цветове, стаи, няколко плочки с фуга, снимка под ъгъл).
 */
export const VERIFIED = {
  // Kronospan Rocko SPC, прегледани на 2026-12-06: равен декор отгоре, без надписи, лога и водни знаци
  "item-1418": "K564 Almond: равен цвят",
  "item-1421": "K024 Beige Pietra Marble: мрамор, цял кадър",
  "item-1422": "K190 Black: равен цвят",
  "item-1425": "K5981 Cashmere: равен цвят",
  "item-1427": "R109 Concrete: бетон, цял кадър",
  "item-1432": "R162B Golden Cane B: гладка мазилка, цял кадър",
  "item-1434": "R166 Greige: равен цвят",
  "item-1436": "R154 Marble Gold: мрамор, цял кадър",
  "item-1443": "K349 Silk Flow: камък, цял кадър",
  "item-1444": "R163 Silver Sage: шарка с листа, цял кадър",
  "item-1445": "R160 Skali: релефна мазилка, цял кадър",
};

/** Отхвърлени при прегледа или нарочно пропуснати (вариант → защо) */
export const REJECTED = {
  "item-3986": "Love Tiles Native Dark Beige: снимката е чиста (една дъска отгоре, 5000×1000), но не минава автоматичната проверка (правилото за надписи по края); проверката не се разхлабва",
};

async function main() {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "get") {
    const text = await page(a, b);
    console.log(text === null ? "няма" : `${text.length} знака`);
    return;
  }
  const file = path.join(CACHE, "candidates.json");
  const all = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const list = ours();
  for (const [brand, adapter] of Object.entries(ADAPTERS)) {
    if (cmd && cmd !== brand) continue;
    for (const id of Object.keys(all)) if (all[id].adapter === brand) delete all[id];
    const found = await adapter(list);
    for (const c of found) all[c.id] = { file: c.file, source: c.source, page: c.page, brand: c.brand, matched: c.matched, adapter: brand };
    console.log(`${brand}: ${found.length} съвпадения със свалена снимка`);
    writeFileSync(file, JSON.stringify(all, null, 1));
  }
  // в проекта влизат само прегледаните съвпадения
  const verified = {};
  for (const [id, c] of Object.entries(all)) {
    if (!(id in VERIFIED) || id in REJECTED || !existsSync(path.join(CACHE, c.file))) continue;
    verified[id] = { file: c.file, source: c.source, page: c.page, brand: c.brand, matched: c.matched };
  }
  const lines = Object.entries(verified).map(([id, e]) => `${JSON.stringify(id)}: ${JSON.stringify(e)}`);
  writeFileSync("data/visualizer/maker-images.json", `{\n${lines.join(",\n")}\n}\n`);
  console.log(`data/visualizer/maker-images.json: ${lines.length} прегледани снимки (от ${Object.keys(all).length} съвпадения)`);
  console.log("заявки по сайтове:", JSON.stringify(state.count));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((error) => { console.error(error); process.exit(1); });
