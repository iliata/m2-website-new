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

/* ------------------------------------------------------------------------------------------------------------
 * САНИТАРИЯ ЗА ВИЗУАЛИЗАТОРА: снимка ОТПРЕД (фронтален изглед) на точно определен артикул от сайта на производителя.
 *
 *   node --use-system-ca scripts/visualizer/fetch-maker-images.mjs fixtures [марка]
 *
 * Съвпадение = артикулният код от нашето име (T461401, E0298V3…) е кодът, изписан на страницата на производителя,
 * включително двата знака за цвят/покритие. Няма ли точно този код, продуктът се пропуска.
 * Изходът —
 *   D:/dev-cache/maker-images/fixtures-candidates.json   всичко намерено и свалено
 *   D:/dev-cache/maker-images/fixtures-front.json        само прегледаните с очи (FIXTURES_VERIFIED)
 *   data/visualizer/fixture-images.json                  същото, за scripts/visualizer/tryable.ts
 *
 * Какво се оказа при проучването (2026-12-06):
 *   Roca (roca.com, roca.es, roca.bg): страниците на продуктите се отварят и кодът се намира (в sitemap.xml адресът
 *     завършва на кода с точки вместо цвета: …-32724H..0), но ВСИЧКИ снимки се подават от /RocaResourceServlet/,
 *     а robots.txt на трите сайта го забранява („Disallow: /RocaResourceServlet/*“). Не се тегли нищо; няма адаптер.
 *   Ideal Standard (idealstandard.bg): /produkti/<първите 5 знака на кода>?c=<последните 2>; снимките са на същия
 *     сайт под /dfsmedia/…/<номер>-<размер>/<име>; името на изгледа отпред завършва на „front-view“.
 *     Размер „source“ е оригиналът: TIFF 2048×2048 с прозрачен фон.
 * ---------------------------------------------------------------------------------------------------------- */

/** Санитарията, която визуализаторът показва днес (data/visualizer/materials.json, type "fixture"), по важност */
export function fixtures() {
  const mats = JSON.parse(readFileSync("data/visualizer/materials.json", "utf8"));
  const { series } = JSON.parse(readFileSync("data/catalog.json", "utf8"));
  const out = [];
  for (const s of series) for (const v of s.variants) {
    if (mats[v.id]?.type !== "fixture") continue;
    const name = v.name || s.name;
    const set = s.categoryId === "cat-342" && /умивалник|мивка/i.test(name);
    const rank = set ? 0 : { "cat-347": 1, "cat-348": 2, "cat-337": 3, "cat-342": 4, "cat-343": 5 }[s.categoryId];
    if (rank === undefined) continue; // ваните (cat-338) и останалото не се търсят
    out.push({ id: v.id, category: s.categoryId, brand: s.brand ?? "", name, rank });
  }
  return out.sort((a, b) => a.rank - b.rank);
}

const EXT = { "image/tiff": "tif", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
/** Като image(), но разширението идва от Content-Type на отговора (оригиналите са ту TIFF, ту PNG) */
export async function imageAny(brand, url, stem) {
  for (const ext of Object.values(EXT)) if (existsSync(path.join(CACHE, brand, `${stem}.${ext}`))) return `${brand}/${stem}.${ext}`;
  const miss = path.join(CACHE, brand, `${stem}.miss`);
  if (existsSync(miss)) return null;
  if (!(await allowed(url, brand))) { console.log(`robots.txt забранява: ${url}`); return null; }
  try {
    const res = await polite(url);
    const ext = EXT[(res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()];
    if (!res.ok || !ext) { writeFileSync(miss, `${res.status} ${res.headers.get("content-type")} ${url}`); return null; }
    writeFileSync(path.join(CACHE, brand, `${stem}.${ext}`), Buffer.from(await res.arrayBuffer()));
    return `${brand}/${stem}.${ext}`;
  } catch (error) {
    console.log(`неуспешно: ${url} (${error.message})`);
    return null;
  }
}

const squash = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

/** Марка → функция, която връща [{ id, file, source, page, brand, matched, code, view }] */
export const FIXTURE_ADAPTERS = {};

/**
 * Ideal Standard (idealstandard.bg, резервно idealstandard.it). Код = буква + 4 цифри (продуктът) + 2 знака (цвят/покритие): T4614 + 01.
 * Страницата се тегли с цвета (?c=01) и се приема само ако под заглавието стои точно нашият код. Когато марката
 * липсва в нашите данни, името трябва да съдържа и колекцията от страницата (Tesi, i.life, Connect…).
 * Снимка = изгледът „front-view“ от галерията на тази страница, чието име или описание носи същия код.
 * Няма ли такъв изглед (огледала, мебели), се взима основната снимка на кода с view "main": тя влиза само ако
 * при прегледа се окаже снимана точно отпред.
 */
FIXTURE_ADAPTERS.idealstandard = async (list) => {
  const brand = "idealstandard";
  // първо българският сайт; артикул, който го няма там, се търси на италианския (същата система, същите снимки)
  const SITES = [["https://www.idealstandard.bg", "produkti"], ["https://www.idealstandard.it", "prodotti"]];
  const out = [];
  for (const o of list) {
    if (o.brand && !/ideal standard/i.test(o.brand)) continue;
    const m = o.name.match(/(?:^|[\s/])([B-Z]\d{4})([0-9A-Z]{2})(?=$|[\s/])/);
    if (!m) continue;
    const code = m[1] + m[2];
    let base, url, html = null;
    for (const [site, dir] of SITES) {
      base = site;
      url = `${site}/${dir}/${m[1].toLowerCase()}?c=${m[2]}`;
      html = await page(brand, url);
      if (html) break;
    }
    if (!html) { console.log(`${o.id} ${code}: няма страница`); continue; }
    const sub = html.match(/<span class="page-subtitle">([^<|]*)\|([^<|]*)\|\s*([A-Z0-9]+)\s*<\/span>/);
    if (!sub || sub[3] !== code) { console.log(`${o.id} ${code}: страницата е за ${sub?.[3] ?? "?"}`); continue; }
    const collection = unescape(sub[2]);
    const named = /ideal standard/i.test(o.brand) || /ideal standard/i.test(o.name) || squash(o.name).includes(squash(collection.split(/\s+/)[0]));
    if (!named) { console.log(`${o.id} ${code}: името ни не назовава ${collection}`); continue; }
    const title = unescape(html.match(/<h1 class="heading3">([^<]*)<\/h1>/)?.[1] ?? "");
    const from = html.indexOf('class="product-detail-gallery"'), to = html.indexOf("product-detail-info", from);
    if (from < 0 || to < 0) { console.log(`${o.id} ${code}: няма галерия`); continue; }
    const shots = new Map();
    for (const g of html.slice(from, to).matchAll(/src="(\/dfsmedia\/[a-z0-9]+\/)(\d+)-\d+\/([a-z0-9-]+)"\s+alt="([^"]*)"/g)) {
      if (!shots.has(g[2])) shots.set(g[2], { prefix: g[1], asset: g[2], slug: g[3], alt: g[4] });
    }
    const mine = [...shots.values()].filter((s) => !/prlistdrw/.test(s.slug) && (s.slug.includes(code.toLowerCase()) || s.alt.toUpperCase().includes(code)));
    const front = mine.filter((s) => /front-?view$/.test(s.slug));
    const pick = front.length === 1 ? front[0] : front.length === 0 && mine.length ? mine[0] : null;
    if (!pick) { console.log(`${o.id} ${code}: ${front.length ? "няколко изгледа отпред" : "няма снимка с този код"}`); continue; }
    const view = front.length === 1 ? "front" : "main";
    const source = `${base}${pick.prefix}${pick.asset}-source/${pick.slug}`;
    let file = await imageAny(brand, source, `${code}-${view}-${pick.asset}`), used = source;
    if (!file) {
      // за някои снимки оригиналът не се подава (връща се страница вместо файл): тогава най-голямата от галерията, 750 px
      used = `${base}${pick.prefix}${pick.asset}-50067/${pick.slug}`;
      file = await imageAny(brand, used, `${code}-${view}-${pick.asset}-750`);
    }
    if (file) out.push({ id: o.id, file, source: used, page: url, brand: "Ideal Standard", matched: `${collection}: ${title} ${code}`, code, view });
  }
  return out;
};

/**
 * Санитария, прегледана с очи (вариант → какво се вижда). САМО тя влиза във fixtures-front.json: точно отпред,
 * продуктът сам, прозрачен или бял фон, без надписи, лога, размерни линии и водни знаци.
 */
export const FIXTURES_VERIFIED = {
  // Ideal Standard, прегледани на 2026-12-06. Всички са рендери „front-view“: точно отпред, леко отгоре, без надписи.
  // TIFF 2048×2048 с прозрачен фон, освен отбелязаните „750 px“ (JPEG на бял фон: оригиналът не се подава).
  "item-5842": "T568001 i.life O конзолна чиния, бяла",
  "item-5843": "T461601 i.life B стояща чиния до стената, бяла (750 px)",
  "item-5845": "T4932V3 Tesi конзолна чиния, черен мат (750 px)",
  "item-5846": "T461458 i.life B конзолна чиния, сив гланц",
  "item-5848": "T461401 i.life B конзолна чиния, бяла",
  "item-5850": "E228801 Connect Air конзолна чиния, бяла (750 px)",
  "item-5851": "T374901 Blend Curve конзолна чиния, бяла (750 px)",
  "item-5855": "T008201 Tesi стояща чиния за казанче, бяла (само чинията, както е артикулът)",
  "item-11564": "T534701 i.life B конзолна чиния с биде дюза, бяла",
  "item-11566": "T459201 i.life S конзолна чиния, бяла",
  "item-11570": "T007801 Tesi конзолна чиния, бяла",
  "item-11572": "W843301 Eurovit моноблок с казанче и седалка, бял (750 px, от idealstandard.it)",
  "item-11573": "T537101 i.life B стояща чиния за казанче с биде дюза, бяла (само чинията)",
  "item-5869": "T509101 i.life B кръгла мивка върху плот 40 см",
  "item-5870": "T508701 i.life B правоъгълна мивка върху плот 60 см",
  "item-5871": "T509201 i.life B правоъгълна мивка върху плот 45 см",
  "item-5873": "T459001 i.life S мивка за мебел 61 см",
  "item-5874": "T460558 i.life B мивка за мебел 60 см, сив гланц",
  "item-5876": "T461001 i.life B мивка за ръце 45 см",
  "item-5877": "T462001 i.life A мивка за мебел 84 см",
  "item-5879": "T461901 i.life A мивка за мебел 64 см",
  "item-5880": "T462101 i.life A мивка за мебел 104 см",
  "item-5883": "E0307V3 Connect Air Cube мивка за ръце 40 см, черен мат",
  "item-5884": "E0298V3 Connect Air мивка 60 см, черен мат",
  "item-5902": "T352201 Tesi мивка 60 см",
  "item-5909": "K078001 Strada мивка за вграждане 59 см (вижда се и частта под плота)",
  "item-5915": "E505501 Connect мивка за вграждане 42 см (снимката е обща за S081001/E5056/E5055 според сайта; вижда се и частта под плота)",
  "item-5916": "E506101 Connect мивка под плот 58 см (вижда се неглазираната долна част)",
  "item-11581": "E505801 Connect мивка под плот 50 см (вижда се неглазираната долна част)",
  "item-11590": "E505001 Connect овална мивка под плот 62 см (вижда се неглазираната долна част)",
  "item-5345": "T5588V3 Tesi конзолна чиния с биде дюза, черен мат",
  "item-5346": "T558801 Tesi конзолна чиния с биде дюза, бяла",
  "item-5347": "T459301 i.life S конзолно биде",
  "item-5349": "T461501 i.life B конзолно биде",
  "item-5351": "T481801 i.life A конзолна чиния с биде дюза, бяла",
  "item-5352": "T3552V3 Tesi конзолно биде, черен мат",
  "item-5602": "R0268WG Eurovit+ колона с две врати, бял гланц (750 px)",
};

/** Отхвърлени при прегледа (вариант → защо) */
export const FIXTURES_REJECTED = {
  // Ideal Standard: за тези кодове сайтът няма изглед отпред; основната снимка е под ъгъл (3/4)
  "item-5853": "E005401 Connect Air: само снимка под ъгъл",
  "item-5854": "E013701 Connect Air: само снимка под ъгъл",
  "item-11563": "T008701 Tesi: само снимка под ъгъл",
  "item-11571": "T007901 Tesi: само снимка под ъгъл",
  "item-5899": "E074601 Connect Air Cube: само снимка под ъгъл",
  "item-5900": "E074201 Connect Air Cube: само снимка под ъгъл",
  "item-5910": "K077901 Strada: само снимка под ъгъл",
  "item-11578": "E872701 Eurovit ъглова мивка: само снимка под ъгъл",
  "item-11582": "E504601 Connect: снимка под ъгъл, с плот и смесител",
  "item-11583": "E028901 Connect Air: само снимка под ъгъл",
  "item-5350": "T457001 Tesi биде: само снимка под ъгъл",
  "item-5600": "T3340BH Mirror&Light: огледалото е снимано под ъгъл",
  "item-5605": "T3278BH Mirror&Light: огледалото е снимано под ъгъл",
  "item-5609": "T3343BH Mirror&Light: огледалото е снимано под ъгъл",
  "item-5610": "T3590AL Mirror&Light шкаф с огледало: сниман под ъгъл",
};

async function fixturesMain(only) {
  const file = path.join(CACHE, "fixtures-candidates.json");
  const all = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const list = fixtures();
  for (const [brand, adapter] of Object.entries(FIXTURE_ADAPTERS)) {
    if (only && only !== brand) continue;
    for (const id of Object.keys(all)) if (all[id].adapter === brand) delete all[id];
    const found = await adapter(list);
    for (const { id, ...c } of found) all[id] = { ...c, adapter: brand };
    console.log(`${brand}: ${found.length} съвпадения със свалена снимка`);
    writeFileSync(file, JSON.stringify(all, null, 1));
  }
  const verified = {};
  for (const [id, c] of Object.entries(all)) {
    if (!(id in FIXTURES_VERIFIED) || id in FIXTURES_REJECTED || !existsSync(path.join(CACHE, c.file))) continue;
    verified[id] = { file: c.file, source: c.source, page: c.page, brand: c.brand, matched: c.matched, code: c.code };
  }
  const lines = Object.entries(verified).map(([id, e]) => `${JSON.stringify(id)}: ${JSON.stringify(e)}`);
  writeFileSync(path.join(CACHE, "fixtures-front.json"), `{\n${lines.join(",\n")}\n}\n`);
  // само прегледаните влизат в данните на сайта (scripts/visualizer/tryable.ts ги пробва първи)
  writeFileSync("data/visualizer/fixture-images.json", `{\n${lines.join(",\n")}\n}\n`);
  console.log(`fixtures-front.json: ${lines.length} прегледани снимки (от ${Object.keys(all).length} съвпадения)`);
  console.log("заявки по сайтове:", JSON.stringify(state.count));
}

async function main() {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "get") {
    const text = await page(a, b);
    console.log(text === null ? "няма" : `${text.length} знака`);
    return;
  }
  if (cmd === "fixtures") return fixturesMain(a);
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
