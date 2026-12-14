/**
 * Фаза 1 — изтегляне на данните от стария сайт m2-bg.com.
 *
 *   npm run scrape                 пълно изтегляне (ползва кеша в .scrape-cache/)
 *   npm run scrape -- --limit 20   бърз тест: само 1-ва страница на категориите, ≤20 продукта и ≤20 статии
 *   npm run scrape -- --refresh    игнорира кеша и тегли наново
 *   npm run scrape -- --delay 2000 пауза между заявките в ms (по подразбиране 1500)
 *   npm run scrape -- --samples 8  само от кеша: всички категории/страници/статии + 8 примерни продукта
 *                                  на раздел; без пренасочвания за продукти (Фаза 1, 2026-12-02)
 *   npm run scrape -- --offline    без никакви заявки към сайта (каквото липсва в кеша, се пропуска)
 *   npm run scrape -- --offline --add data/review/old-site-new-products.json
 *                                  внася нови продукти от стария сайт: всичко останало идва от кеша, от мрежата се
 *                                  теглят само страниците на продуктите от списъка (той идва от
 *                                  npm run prices:refresh-old-site). След това: вижте docs/DATA.md → „Нови продукти“.
 *   Прекъснато пълно изтегляне продължава с просто `npm run scrape` — изтегленото идва от кеша.
 *   Пълният списък с открити продукти: .scrape-cache/product-index.json.
 *
 * Старият сайт е собствена CMS (не WooCommerce/OpenCart): няма sitemap.xml и няма публично JSON API.
 * Затова: меню → дърво на категориите → страници на категориите (с пагинация) → страници на продуктите.
 * От всяка страница на продукт се чете JSON-LD (Product) + видимата таблица с характеристики и цена.
 *
 * Учтивост: спазва robots.txt (и Crawl-delay, ако има), една заявка наведнъж, ≥1.5 s между заявките,
 * повторни опити с нарастваща пауза, общ User-Agent. Всеки отговор се кешира в .scrape-cache/,
 * така че повторно пускане не удря сайта.
 *
 * Пише: data/categories.source.json, products.json, posts.json, pages.json, redirects.json, scrape-report.json.
 * Не копира визията на стария сайт — само данни и адреси (без CSS, класове, inline стилове, скриптове).
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";
import type { Element } from "domhandler";
import type { Availability, Category, Price, Product } from "../lib/catalog/types";
import { sections, type SectionId } from "../config/sections";

// ───────────────────────── настройки ─────────────────────────

const ORIGIN = "https://m2-bg.com";
const USER_AGENT = "M2-site-migration/1.0";
const ROOT = process.cwd();
const CACHE_DIR = path.join(ROOT, ".scrape-cache");
const DATA_DIR = path.join(ROOT, "data");

const args = process.argv.slice(2);
const argValue = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const LIMIT = argValue("--limit") ? Number(argValue("--limit")) : undefined;
const REFRESH = args.includes("--refresh");
let DELAY_MS = argValue("--delay") ? Number(argValue("--delay")) : 1500;
const MAX_RETRIES = 4;
/**
 * --samples N: режим „примери“ — само от кеша (без мрежа), N продукта на раздел в products.json,
 * без пренасочвания за продукти. Ако раздел има < SAMPLE_MIN изтеглени продукта, се теглят
 * до SAMPLE_FILL_MAX нови страници само за него (освен с --offline).
 * --offline: никакви мрежови заявки — каквото липсва в кеша, се пропуска.
 */
const SAMPLES = argValue("--samples") ? Number(argValue("--samples")) : undefined;
const OFFLINE = args.includes("--offline");
/** --add <файл>: [{ oldId, path, listedIn }] — нови продукти на стария сайт, които ги няма в кешираните списъци */
const ADD = argValue("--add");
const SAMPLE_MIN = 5;
const SAMPLE_FILL_MAX = 10;
/** Разрешени ли са мрежови заявки в момента (в режим „примери“ — само при допълване на раздел). */
let networkAllowed = !OFFLINE && SAMPLES === undefined;

/**
 * Стара коренна категория (id от m2-bg.com) → раздел на новия сайт (config/sections.ts).
 * Подкатегориите наследяват раздела на родителя. Липсващите тук остават sectionId: null
 * и се изброяват в scrape-report.json → unmappedCategories.
 */
const SECTION_BY_OLD_ROOT: Record<string, SectionId> = {
  "38": "floors", // ламинат
  "47": "floors", // паркет
  "401": "floors", // хибриден паркет
  "49": "floors", // LVT (SPC)
  "267": "floors", // PVC настилки
  "436": "floors", // линолеум
  "51": "floors", // мокет
  "328": "floors", // принтиран мокет
  "282": "floors", // спортни настилки
  "333": "floors", // подложки
  "334": "floors", // первази
  "402": "floors", // лайсни
  "62": "walls", // стенни облицовки
  "106": "bath", // плочки — гранитогрес и фаянс
  "280": "bath", // санитарен фаянс
  "70": "doors", // интериорни врати
  "285": "doors", // каси за интериорни врати
  "352": "doors", // дръжки за интериорни врати
  "65": "outdoor", // декинг
  "329": "outdoor", // изкуствена трева
  "271": "pro", // професионални инструменти и аксесоари ROMUS (2026-12-02: за примерите в раздел „За професионалисти“)
  // неясни (остават null): 284 разпродажба, 36 промоции
};

/** Страници, които получават кратък адрес /<slug>; останалите → /stranitsi/<slug>. */
const MAIN_PAGE_SLUGS: Record<string, string> = {
  "2": "za-nas",
  "3": "kontakti",
  "6": "uslugi",
  // правните страници: същите адреси като в менюто долу (content/navigation.ts) — преглед, т. 14
  "11": "obshti-uslovia",
  "245": "politika-za-poveritelnost",
};
const MAIN_PAGE_SLUG_SET = new Set(["za-nas", "kontakti", "uslugi", "obekti", "obshti-uslovia", "politika-za-poveritelnost"]);

// ───────────────────────── отчет ─────────────────────────

const report = {
  startedAt: new Date().toISOString(),
  finishedAt: "",
  durationSeconds: 0,
  approach: "",
  options: { limit: LIMIT ?? null, refresh: REFRESH, delayMs: DELAY_MS, samples: SAMPLES ?? null, offline: OFFLINE },
  requests: { network: 0, cache: 0, retries: 0, skippedNotCached: 0 },
  counts: {} as Record<string, number>,
  unmappedCategories: [] as { id: string; name: string; sourceUrl?: string }[],
  warnings: [] as string[],
  failedUrls: [] as { url: string; status: number | string }[],
};
const warn = (msg: string) => {
  report.warnings.push(msg);
  console.warn("! " + msg);
};

// ───────────────────────── учтиво теглене с кеш ─────────────────────────

let lastRequestAt = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface CachedResponse {
  url: string;
  status: number;
  fetchedAt: string;
  body: string;
}

function cacheFile(url: string) {
  return path.join(CACHE_DIR, createHash("sha1").update(url).digest("hex") + ".json");
}

const robotsRules: { allow: string[]; disallow: string[] } = { allow: [], disallow: [] };

function robotsAllowed(url: string): boolean {
  const p = new URL(url).pathname;
  const longest = (rules: string[]) =>
    rules.filter((r) => r && p.startsWith(r)).reduce((m, r) => Math.max(m, r.length), -1);
  const d = longest(robotsRules.disallow);
  if (d < 0) return true;
  return longest(robotsRules.allow) >= d;
}

async function fetchPage(url: string, opts: { useCache?: boolean } = {}): Promise<CachedResponse | null> {
  const file = cacheFile(url);
  if (!REFRESH && opts.useCache !== false) {
    try {
      const cached = JSON.parse(await readFile(file, "utf8")) as CachedResponse;
      report.requests.cache++;
      return cached;
    } catch {
      /* няма в кеша (или файлът е недописан) */
    }
  }
  if (!networkAllowed) {
    report.requests.skippedNotCached++;
    return null;
  }
  if (!url.endsWith("/robots.txt") && !robotsAllowed(url)) {
    warn(`robots.txt забранява ${url} — пропуснат`);
    return null;
  }
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const wait = lastRequestAt + DELAY_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    report.requests.network++;
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, "Accept-Language": "bg,en;q=0.5" },
        redirect: "follow",
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status === 429 || res.status >= 500) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      const body = await res.text();
      const out: CachedResponse = { url, status: res.status, fetchedAt: new Date().toISOString(), body };
      await writeFile(file, JSON.stringify(out));
      return out;
    } catch (err) {
      const status = (err as { status?: number }).status ?? String((err as Error).message);
      if (attempt === MAX_RETRIES) {
        report.failedUrls.push({ url, status });
        warn(`неуспешно: ${url} (${status})`);
        return null;
      }
      report.requests.retries++;
      const backoff = 2000 * 2 ** attempt;
      console.warn(`  повторен опит след ${backoff} ms: ${url} (${status})`);
      await sleep(backoff);
    }
  }
  return null;
}

async function fetchHtml(url: string): Promise<cheerio.CheerioAPI | null> {
  const res = await fetchPage(url);
  if (!res) return null;
  if (res.status !== 200) {
    report.failedUrls.push({ url, status: res.status });
    warn(`HTTP ${res.status}: ${url}`);
    return null;
  }
  return cheerio.load(res.body);
}

async function loadRobots() {
  // в режим без мрежа — последното кеширано копие
  const res = await fetchPage(`${ORIGIN}/robots.txt`, { useCache: !networkAllowed });
  if (!res || res.status !== 200) return;
  // Групите за „*“ и за нашия агент. Без група за тях → всичко е разрешено.
  let applies = false;
  let inGroupHeader = false;
  for (const raw of res.body.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      const match = value === "*" || USER_AGENT.toLowerCase().startsWith(value.toLowerCase());
      applies = inGroupHeader ? applies || match : match;
      inGroupHeader = true;
      continue;
    }
    inGroupHeader = false;
    if (!applies) continue;
    if (key === "disallow") robotsRules.disallow.push(value);
    else if (key === "allow") robotsRules.allow.push(value);
    else if (key === "crawl-delay") {
      const s = Number(value);
      if (s > 0) DELAY_MS = Math.max(DELAY_MS, s * 1000);
    }
  }
  console.log(`robots.txt: disallow ${JSON.stringify(robotsRules.disallow)}, пауза ${DELAY_MS} ms`);
}

// ───────────────────────── помощни ─────────────────────────

// Транслитерацията е обща със сайта (филтри, адреси) — lib/slug.ts
export { slugify } from "../lib/slug";
import { slugify } from "../lib/slug";

/** „ЛАМИНАТ“ → „Ламинат“, „VICO (С ФАЛЦ)“ → „Vico (с фалц)“, „LVT (SPC) НАСТИЛКИ“ → „LVT (SPC) настилки“. */
function sentenceCase(name: string): string {
  const letters = name.replace(/[^A-Za-zА-Яа-я]/g, "");
  name = name.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
  if (letters !== letters.toUpperCase()) return name.trim(); // вече е със смесен регистър
  let first = true;
  return name
    .trim()
    .split(/(\s+|[()\-–,/])/)
    .map((w) => {
      if (!/[A-Za-zА-Яа-я]/.test(w)) return w;
      let res: string;
      if (/^[A-Z0-9]+$/.test(w) && (w.length <= 4 || /\d/.test(w))) res = w; // LVT, SPC, PVC, 3D, 4V
      else if (/^[A-Z]/.test(w)) res = w[0] + w.slice(1).toLowerCase(); // VICO → Vico
      else res = w.toLowerCase();
      if (first) {
        res = res[0].toUpperCase() + res.slice(1);
        first = false;
      }
      return res;
    })
    .join("");
}

const abs = (href: string) => new URL(href, ORIGIN + "/").toString();
const pathOf = (href: string) => {
  const u = new URL(href, ORIGIN + "/");
  return u.pathname;
};
const text = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

const CAT_RE = /^\/bg\/(\d+)\/(?:(\d+)\/)?([^/]+)\.htm$/; // /bg/38/laminat.htm, /bg/38/2/laminat.htm
const ITEM_RE = /^\/bg\/item\/(\d+)\/([^/]+)\.htm$/;
const BLOG_RE = /^\/bg\/blog-(\d+)-(.+)\.htm$/;

/** Пътят такъв, какъвто е в HTML (декодиран), и URL-кодираният му вариант, ако има не-ASCII знаци. */
function pathVariants(p: string): string[] {
  const decoded = safeDecode(p);
  const encoded = encodeURI(decoded);
  return [...new Set([decoded, encoded])];
}
function safeDecode(p: string) {
  try {
    return decodeURI(p);
  } catch {
    return p;
  }
}

// ───────────────────────── почистване на HTML ─────────────────────────

const KEEP_TAGS = new Set([
  "p", "h2", "h3", "h4", "h5", "ul", "ol", "li", "strong", "em", "a", "br", "img", "table", "thead", "tbody",
  "tr", "td", "th", "blockquote", "figure", "figcaption", "hr", "sup", "sub",
]);
const RENAME: Record<string, string> = { b: "strong", i: "em", h1: "h2", h6: "h5" };
const BLOCK_TAGS = new Set(["p", "h2", "h3", "h4", "h5", "ul", "ol", "li", "table", "blockquote", "figure", "hr", "div", "section"]);
const WRAPPER_BLOCKS = new Set(["div", "section", "article", "aside", "header", "footer", "dl", "dt", "dd", "center"]);
const DROP_TAGS = new Set(["script", "style", "noscript", "form", "input", "button", "select", "textarea", "svg", "link", "meta"]);

type LinkMapper = (absUrl: string) => string;

/**
 * Оставя само смислов HTML: без класове, id, inline стилове, скриптове и обвивки на стария дизайн.
 * Вътрешните връзки се пренаписват с linkMapper (стар адрес → нов адрес), снимките стават абсолютни.
 */
function cleanHtml(html: string, mapLink: LinkMapper): string {
  const $ = cheerio.load(`<div id="__root">${html}</div>`, null, false);
  const root = $("#__root");
  root.find("*").contents().filter((_, n) => n.type === "comment").remove();
  root.contents().filter((_, n) => n.type === "comment").remove();

  root.find("iframe").each((_, el) => {
    const src = $(el).attr("src");
    if (src && /youtube|youtu\.be|vimeo/.test(src)) $(el).replaceWith(`<p><a href="${abs(src)}">Видео</a></p>`);
    else $(el).remove();
  });

  const all = root.find("*").toArray().reverse() as Element[];
  for (const el of all) {
    let tag = el.tagName.toLowerCase();
    const $el = $(el);
    if (DROP_TAGS.has(tag)) {
      $el.remove();
      continue;
    }
    if (RENAME[tag]) {
      el.tagName = RENAME[tag];
      tag = RENAME[tag];
    }
    if (!KEEP_TAGS.has(tag)) {
      // блокова обвивка само с текст/вградени елементи → абзац; иначе просто се маха обвивката
      const hasBlockChild = $el.children().toArray().some((c) => BLOCK_TAGS.has((c as Element).tagName.toLowerCase()));
      if (WRAPPER_BLOCKS.has(tag) && !hasBlockChild && (text($el.text()) || $el.find("img").length)) {
        $el.replaceWith($("<p></p>").append($el.contents()));
      } else {
        $el.replaceWith($el.contents());
      }
      continue;
    }
    const keep: Record<string, string> = {};
    if (tag === "a") {
      const href = $el.attr("href");
      if (href && !href.startsWith("javascript:") && href !== "#") {
        keep.href = /^(mailto:|tel:|#)/.test(href) ? href : mapLink(abs(href));
      }
    } else if (tag === "img") {
      const src = $el.attr("src") ?? $el.attr("data-src");
      if (!src) {
        $el.remove();
        continue;
      }
      keep.src = abs(src);
      keep.alt = $el.attr("alt") ?? "";
    } else if (tag === "td" || tag === "th") {
      for (const a of ["colspan", "rowspan"]) if ($el.attr(a)) keep[a] = $el.attr(a)!;
    }
    for (const name of Object.keys(el.attribs)) $el.removeAttr(name);
    for (const [k, v] of Object.entries(keep)) $el.attr(k, v);
    if (tag === "a" && !keep.href) $el.replaceWith($el.contents());
  }
  // празни абзаци/заглавия
  root.find("p, h2, h3, h4, h5, li, strong, em").each((_, el) => {
    const $el = $(el);
    if (!text($el.text()) && !$el.find("img, br").length) $el.remove();
  });
  return (root.html() ?? "")
    .replace(/ /g, " ")
    .replace(/[ \t]*\n[ \t\n]*/g, "\n")
    .replace(/(<br>\s*){3,}/g, "<br><br>")
    .trim();
}

const htmlToText = (html: string) => text(cheerio.load(`<div>${html}</div>`).text());

// ───────────────────────── модели на изхода ─────────────────────────

interface RawCategory {
  oldId: string;
  name: string;
  path: string; // стар път (страница 1)
  parentOldId: string | null;
  order: number;
  image?: string;
  description?: string;
  listing: boolean;
  itemIds: Set<string>;
  pageCount: number;
  resultCount?: number;
  fromNav: boolean;
}

interface RawItem {
  oldId: string;
  path: string;
  listedIn: Set<string>;
}

export interface Post {
  id: string;
  slug: string;
  title: string;
  date: string | null;
  author?: string;
  excerpt: string;
  content: string;
  image?: string;
  images: string[];
  faq?: { question: string; answer: string }[];
  sourceUrl: string;
}

export interface SitePage {
  id: string;
  slug: string;
  title: string;
  content: string;
  images: string[];
  sourceUrl: string;
}

export interface Redirect {
  from: string;
  to: string;
}

// ───────────────────────── разбор ─────────────────────────

const categories = new Map<string, RawCategory>();
const items = new Map<string, RawItem>();
const pageCandidates = new Map<string, { path: string; name: string; order: number }>();
const tileImages = new Map<string, string>(); // стар id на категория → снимка от плочка

function collectTileImages($: cheerio.CheerioAPI) {
  $("a.item-link[style*='background-image']").each((_, a) => {
    const href = $(a).attr("href") ?? "";
    const m = pathOf(href).match(CAT_RE);
    const img = ($(a).attr("style") ?? "").match(/url\(([^)]+)\)/)?.[1]?.replace(/["']/g, "");
    if (m && img) tileImages.set(m[1], abs(img));
  });
}

function parseNav($: cheerio.CheerioAPI) {
  let order = 0;
  const walk = (ul: cheerio.Cheerio<Element>, parent: string | null) => {
    ul.children("li").each((_, li) => {
      const a = $(li).children("a").first();
      const p = pathOf(a.attr("href") ?? "");
      const m = p.match(CAT_RE);
      if (!m) return;
      const id = m[1];
      if (!categories.has(id)) {
        categories.set(id, {
          oldId: id,
          name: text(a.text()),
          path: p,
          parentOldId: parent,
          order: order++,
          listing: true,
          itemIds: new Set(),
          pageCount: 0,
          fromNav: true,
        });
      }
      const sub = $(li).children("ul").first();
      if (sub.length) walk(sub as cheerio.Cheerio<Element>, id);
    });
  };
  const productsLi = $("nav li.cat-4").first();
  if (!productsLi.length) throw new Error("Не намерих менюто „Продукти“ (li.cat-4) — структурата на сайта се е променила.");
  walk(productsLi.children("ul").first() as cheerio.Cheerio<Element>, null);

  // Останалите точки от менюто и „Полезно“ във футъра → кандидати за страници
  let pOrder = 0;
  $("nav > ul > li > a, .footer-nav a, footer a").each((_, a) => {
    const p = pathOf($(a).attr("href") ?? "");
    const m = p.match(CAT_RE);
    if (!m || categories.has(m[1]) || m[1] === "4") return;
    if (!pageCandidates.has(m[1])) pageCandidates.set(m[1], { path: p, name: text($(a).text()), order: pOrder++ });
  });
}

/** Обхожда списъка на категория с всичките му страници. */
async function crawlCategory(cat: RawCategory) {
  const m = cat.path.match(CAT_RE)!;
  const slug = m[3];
  const $ = await fetchHtml(abs(cat.path));
  if (!$) return;
  collectTileImages($);
  const listing = $(".item-list.main-items");
  const count = Number($(".item-filter h2 small").text().match(/(\d+)/)?.[1] ?? NaN);
  if (!listing.length && Number.isNaN(count)) {
    cat.listing = false;
    return;
  }
  cat.resultCount = Number.isNaN(count) ? undefined : count;

  // Описание: кратко на страницата + пълно на /bg/manufacturer/<id>/<slug>.htm, ако има „Прочети повече“
  const more = $(".short-desc a[href*='/manufacturer/']").attr("href");
  if (more) {
    const $d = await fetchHtml(abs(more));
    const full = $d
      ? ($d(".content .info-desc, .content .article-description, .content .cont-wrapper").first().html() ??
        $d("main .content").first().html())
      : null;
    if (full) cat.description = full;
  }
  if (!cat.description) {
    const short = $(".short-desc").clone();
    short.find("a.btn").remove();
    const t = text(short.text()).replace(/\.\.\.$/, "").trim();
    if (t) cat.description = `<p>${t}</p>`;
  }

  const addItems = ($p: cheerio.CheerioAPI) => {
    $p(".item-list.main-items .item-cell .info h3 a").each((_, a) => {
      const p = pathOf($p(a).attr("href") ?? "");
      const im = p.match(ITEM_RE);
      if (!im) return;
      cat.itemIds.add(im[1]);
      const it = items.get(im[1]) ?? { oldId: im[1], path: p, listedIn: new Set<string>() };
      it.listedIn.add(cat.oldId);
      items.set(im[1], it);
    });
  };
  addItems($);

  const pageNums = $(".pagination a")
    .toArray()
    .map((a) => Number(pathOf($(a).attr("href") ?? "").match(CAT_RE)?.[2] ?? 0));
  const lastPage = Math.max(1, ...pageNums, cat.resultCount ? Math.ceil(cat.resultCount / 15) : 1);
  cat.pageCount = lastPage;
  if (LIMIT) return;

  // Родителската категория показва и продуктите на подкатегориите. Подкатегориите се обхождат първи;
  // ако те вече покриват всички резултати на родителя, останалите му страници не се теглят (по-малко заявки).
  const descendants = [...categories.values()].filter((c) => {
    for (let p = c.parentOldId; p; p = categories.get(p)?.parentOldId ?? null) if (p === cat.oldId) return true;
    return false;
  });
  if (descendants.length && cat.resultCount !== undefined) {
    const union = new Set(descendants.flatMap((c) => [...c.itemIds]));
    if (union.size >= cat.resultCount && [...cat.itemIds].every((id) => union.has(id))) {
      for (const id of union) {
        cat.itemIds.add(id);
        items.get(id)?.listedIn.add(cat.oldId);
      }
      return;
    }
  }

  for (let page = 2; page <= lastPage; page++) {
    const $p = await fetchHtml(`${ORIGIN}/bg/${cat.oldId}/${page}/${slug}.htm`);
    if ($p) addItems($p);
  }
  if (cat.resultCount !== undefined && cat.itemIds.size !== cat.resultCount) {
    warn(`Категория ${cat.oldId} „${cat.name}“: сайтът казва ${cat.resultCount} резултата, намерени ${cat.itemIds.size}`);
  }
}

const UNIT_MAP: [RegExp, string][] = [
  [/^кв\.?\s*м\.?$|^м2$|^м²$/i, "м²"],
  [/^л\.?\s*м\.?$|^лин\.?\s*м\.?$/i, "л.м."],
  [/^бр\.?$/i, "бр."],
  [/^пак\.?$|^пакет$/i, "пакет"],
  [/^к-т\.?$|^компл\.?$|^комплект$/i, "комплект"],
  [/^м\.?$/i, "м"],
  [/^кг\.?$/i, "кг"],
  [/^л\.?$/i, "л"],
  [/^ролка$/i, "ролка"],
];

function parseAmount(s: string): number | null {
  const m = s.replace(/\s/g, "").match(/(\d+(?:[.,]\d+)?)/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

const unknownUnits = new Map<string, number>();
const packPrices = { count: 0 };

function parsePrice(
  $: cheerio.CheerioAPI,
  ld: Record<string, unknown> | null,
): { price: Price | null; oldPrice: Price | null; secondaryPrice: Price | null } {
  const bar = $(".item-overview .shopping .price-bar").first();
  const barText = text(bar.text());
  if (!bar.length || /при запитване/i.test(barText)) return { price: null, oldPrice: null, secondaryPrice: null };
  const total = bar.find(".total-price").first();
  let amount = parseAmount(total.text());
  let currency: Price["currency"] | null = null;
  const cls = total.attr("class") ?? "";
  if (/price-in-EUR/.test(cls) || /€|EUR/.test(barText)) currency = "EUR";
  else if (/price-in-BGN/.test(cls) || /лв/.test(barText)) currency = "BGN";
  if (amount === null) {
    const offers = (ld?.offers ?? {}) as Record<string, string>;
    const ldAmount = Number(offers.price);
    if (ldAmount > 0) {
      amount = ldAmount;
      currency = (offers.priceCurrency as Price["currency"]) ?? currency;
    }
  }
  if (amount === null || amount <= 0 || !currency) return { price: null, oldPrice: null, secondaryPrice: null };

  // мярката е текстът след „с ДДС“ в главния блок с цената
  const main = bar.children("strong").first().clone();
  main.find(".convert-price-to").remove();
  const unitRaw = text(main.text()).split(/с ДДС/i)[1]?.trim() ?? "";
  let unit: string | undefined;
  if (unitRaw) {
    unit = UNIT_MAP.find(([re]) => re.test(unitRaw))?.[1];
    if (!unit) {
      unit = unitRaw;
      unknownUnits.set(unitRaw, (unknownUnits.get(unitRaw) ?? 0) + 1);
    }
  }
  // Втора цена (напр. „90.67 € бр.“ = цена за пакет/брой): пази се както е, нищо не се преизчислява (решение 6, Фаза 2).
  let secondaryPrice: Price | null = null;
  const emText = text(bar.find("em").first().text());
  if (emText && /€|лв/.test(emText)) {
    packPrices.count++;
    const secAmount = parseAmount(emText);
    const secUnitRaw = emText.split(/€|лв\.?/)[1]?.trim() ?? "";
    const secUnit = secUnitRaw ? (UNIT_MAP.find(([re]) => re.test(secUnitRaw))?.[1] ?? secUnitRaw) : undefined;
    if (secAmount && secAmount > 0) {
      secondaryPrice = { amount: secAmount, currency: /€/.test(emText) ? "EUR" : "BGN", ...(secUnit ? { unit: secUnit } : {}) };
    }
  }

  const price: Price = { amount, currency, ...(unit ? { unit } : {}) };
  const oldAmount = parseAmount(bar.find(".line-through").first().text());
  const oldPrice = oldAmount && oldAmount > amount ? { ...price, amount: oldAmount } : null;
  return { price, oldPrice, secondaryPrice };
}

function parseAvailability($: cheerio.CheerioAPI, ld: Record<string, unknown> | null): Availability {
  const t = text($(".item-overview").text()).toLowerCase();
  if (/изчерпан|няма наличност|не е наличен/.test(t)) return "out_of_stock";
  if (/по поръчка|по заявка|срок на доставка/.test(t)) return "on_order";
  if (/в наличност|наличен в склад|налично/.test(t)) return "in_stock";
  const a = String(((ld?.offers ?? {}) as Record<string, string>).availability ?? "");
  if (/OutOfStock|Discontinued/i.test(a)) return "out_of_stock";
  if (/PreOrder|BackOrder/i.test(a)) return "on_order";
  // JSON-LD на стария сайт дава InStock за всичко (и за „цена при запитване“) — не е надеждно.
  return "unknown";
}

const ATTR_KEYS: Record<string, string> = {
  клас: "Клас",
  дебелина: "Дебелина",
  дължина: "Дължина",
  широчина: "Ширина",
  ширина: "Ширина",
  височина: "Височина",
  размер: "Размер",
  размери: "Размер",
  формат: "Формат",
  цвят: "Цвят",
  декор: "Декор",
  помещение: "Помещение",
  помещения: "Помещение",
  производител: "Производител",
  марка: "Производител",
  колекция: "Колекция",
  фаска: "Фаска",
  "тип на редене": "Тип на редене",
  приложение: "Приложение",
};
const normKey = (k: string) => {
  const key = text(k).replace(/:$/, "");
  return ATTR_KEYS[key.toLowerCase()] ?? key.charAt(0).toUpperCase() + key.slice(1);
};

interface ParsedItem {
  oldId: string;
  path: string;
  name: string;
  code: string;
  brand?: string;
  breadcrumb: { id: string; name: string; path: string }[];
  images: string[];
  descriptionHtml: string;
  price: Price | null;
  oldPrice: Price | null;
  secondaryPrice: Price | null;
  availability: Availability;
  attributes: Record<string, string>;
  relatedOldIds: string[];
}

function readLdProduct($: cheerio.CheerioAPI): Record<string, unknown> | null {
  for (const s of $("script[type='application/ld+json']").toArray()) {
    try {
      const data = JSON.parse($(s).html() ?? "");
      const list = Array.isArray(data) ? data : [data];
      const p = list.find((x) => x?.["@type"] === "Product");
      if (p) return p;
    } catch {
      /* счупен JSON-LD — пропускаме */
    }
  }
  return null;
}

async function scrapeItem(raw: RawItem): Promise<ParsedItem | null> {
  const $ = await fetchHtml(abs(raw.path));
  if (!$) return null;
  const ld = readLdProduct($);
  const name = text($(".item-description h2 > span").first().text()) || text(ld?.name as string) || text($("h2").first().text());
  if (!name) {
    warn(`Продукт ${raw.oldId}: няма име (${raw.path})`);
    return null;
  }
  const breadcrumb: ParsedItem["breadcrumb"] = [];
  $(".breadcrumb [property='itemListElement'] a").each((_, a) => {
    const p = pathOf($(a).attr("href") ?? "");
    const m = p.match(CAT_RE);
    if (m) breadcrumb.push({ id: m[1], name: text($(a).attr("title") ?? $(a).text()), path: p });
  });

  const images: string[] = [];
  const pushImg = (u?: string) => {
    if (!u) return;
    const a = abs(u);
    if (!images.includes(a)) images.push(a);
  };
  $(".item-gallery .big-img a").each((_, a) => pushImg($(a).attr("href")));
  $(".item-gallery ul li a").each((_, a) => pushImg($(a).attr("href")));
  if (!images.length) {
    const ldImg = ld?.image;
    (Array.isArray(ldImg) ? ldImg : ldImg ? [ldImg] : []).forEach((u) => pushImg(String(u)));
  }

  const attributes: Record<string, string> = {};
  $(".item-specs > ul > li").each((_, li) => {
    const strong = $(li).find("strong").first();
    const value = text(strong.text());
    const key = text($(li).clone().children("strong").remove().end().text());
    if (key && value) attributes[normKey(key)] = value;
  });
  if (!attributes["Размер"] && attributes["Дължина"] && attributes["Ширина"]) {
    const l = attributes["Дължина"].match(/^([\d.,]+)\s*mm$/i)?.[1];
    const w = attributes["Ширина"].match(/^([\d.,]+)\s*mm$/i)?.[1];
    if (l && w) attributes["Размер"] = `${l} × ${w} mm`;
  }

  const brand = text((ld?.brand as string) ?? "") || attributes["Производител"] || undefined;
  const sku = text(String(ld?.sku ?? ""));
  const { price, oldPrice, secondaryPrice } = parsePrice($, ld);

  const relatedOldIds: string[] = [];
  $(".related-items .item-cell .info h3 a").each((_, a) => {
    const m = pathOf($(a).attr("href") ?? "").match(ITEM_RE);
    if (m && m[1] !== raw.oldId && !relatedOldIds.includes(m[1])) relatedOldIds.push(m[1]);
  });

  return {
    oldId: raw.oldId,
    path: raw.path,
    name,
    code: sku || raw.oldId,
    brand,
    breadcrumb,
    images,
    descriptionHtml: $(".item-specs .info-desc").first().html() ?? "",
    price,
    oldPrice,
    secondaryPrice,
    availability: parseAvailability($, ld),
    attributes,
    relatedOldIds,
  };
}

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};
function parseDate(s: string): string | null {
  const m = text(s).match(/^(\d{1,2})\s+([A-Za-z]{3})\w*\s+(\d{4})$/);
  if (!m || !MONTHS[m[2].toLowerCase()]) return null;
  return `${m[3]}-${MONTHS[m[2].toLowerCase()]}-${m[1].padStart(2, "0")}`;
}

interface RawPost {
  oldId: string;
  path: string;
  title: string;
  date: string | null;
  excerpt: string;
  listImage?: string;
  contentHtml: string;
  faq?: { question: string; answer: string }[];
}

async function scrapeBlog(): Promise<RawPost[]> {
  const list: { oldId: string; path: string; title: string; date: string | null; excerpt: string; image?: string }[] = [];
  const seen = new Set<string>();
  let url: string | null = `${ORIGIN}/bg/75/blog.htm`;
  for (let page = 1; url && page < 50; page++) {
    const $ = await fetchHtml(url);
    if (!$) break;
    $(".item-list.blog .item-cell").each((_, cell) => {
      const a = $(cell).find("dt a").first();
      const p = pathOf(a.attr("href") ?? "");
      const m = safeDecode(p).match(BLOG_RE);
      if (!m || seen.has(m[1])) return;
      seen.add(m[1]);
      const img = $(cell).find("dd.img img").attr("src");
      list.push({
        oldId: m[1],
        path: safeDecode(p),
        title: text(a.text()),
        date: parseDate($(cell).find(".date").first().text()),
        excerpt: text($(cell).find("dd.info > p").first().text()).replace(/\s*\.\.\.$/, "…"),
        image: img ? abs(img) : undefined,
      });
    });
    const next = $(".pagination a[rel='next']").attr("href");
    url = next ? abs(next) : null;
  }
  const out: RawPost[] = [];
  for (const entry of LIMIT ? list.slice(0, LIMIT) : list) {
    const $ = await fetchHtml(abs(encodeURI(entry.path)));
    if (!$) continue;
    const article = $("article.article-description").first();
    const faq: RawPost["faq"] = [];
    article.find("script[type='application/ld+json']").each((_, s) => {
      try {
        const data = JSON.parse($(s).html() ?? "");
        if (data?.["@type"] === "FAQPage") {
          for (const q of data.mainEntity ?? []) faq.push({ question: text(q.name), answer: text(q.acceptedAnswer?.text) });
        }
      } catch {
        /* пропускаме */
      }
    });
    article.find(".article-meta").remove();
    article.find("[data-m2='related']").remove(); // блок „Вижте още“ — навигация на стария сайт
    out.push({
      ...entry,
      title: text($(".hero-section h2").first().text()) || entry.title,
      date: entry.date ?? parseDate(article.find(".date").first().text()),
      listImage: entry.image,
      contentHtml: article.html() ?? "",
      faq: faq.length ? faq : undefined,
    });
  }
  return out;
}

interface RawPage {
  oldId: string;
  path: string;
  title: string;
  contentHtml: string;
}

async function scrapePage(id: string, p: { path: string; name: string }): Promise<RawPage | "listing" | null> {
  const $ = await fetchHtml(abs(p.path));
  if (!$) return null;
  if ($(".item-list.main-items").length || $(".item-filter").length) return "listing";
  const content = $("main .content").first().clone();
  content.find(".form-elements, form, script, .breadcrumb, .side-bar").remove();
  const title =
    text(content.find(".hero-section h2").first().text()) ||
    text($(".breadcrumb strong").first().text()) ||
    p.name;
  content.find(".hero-section").first().remove();
  return { oldId: id, path: p.path, title: sentenceCase(title), contentHtml: content.html() ?? "" };
}

// ───────────────────────── раздели и примерни продукти ─────────────────────────

function sectionOf(oldId: string): SectionId | null {
  let c = categories.get(oldId);
  while (c) {
    if (SECTION_BY_OLD_ROOT[c.oldId]) return SECTION_BY_OLD_ROOT[c.oldId];
    c = c.parentOldId ? categories.get(c.parentOldId) : undefined;
  }
  return SECTION_BY_OLD_ROOT[oldId] ?? null;
}

function sectionOfItem(p: { oldId: string; breadcrumb?: ParsedItem["breadcrumb"] }): SectionId | null {
  for (const b of [...(p.breadcrumb ?? [])].reverse()) {
    const s = sectionOf(b.id);
    if (s) return s;
  }
  for (const c of items.get(p.oldId)?.listedIn ?? []) {
    const s = sectionOf(c);
    if (s) return s;
  }
  return null;
}

/** Подрежда така, че първо идва по един от всяка категория, после по втори и т.н. */
function diversify<T>(list: T[], key: (x: T) => string): T[] {
  const seen = new Map<string, number>();
  return list
    .map((x, idx) => {
      const k = key(x);
      const round = seen.get(k) ?? 0;
      seen.set(k, round + 1);
      return { x, round, idx };
    })
    .sort((a, b) => a.round - b.round || a.idx - b.idx)
    .map((e) => e.x);
}

function sampleScore(p: ParsedItem): number {
  const desc = htmlToText(p.descriptionHtml).length;
  return (
    (p.images.length ? 3 + Math.min(p.images.length, 4) : 0) +
    (desc >= 300 ? 3 : desc >= 80 ? 2 : 0) +
    Math.min(Object.keys(p.attributes).length, 6) +
    (p.code && p.code !== p.oldId ? 1 : 0) +
    (p.brand ? 1 : 0)
  );
}

/**
 * Избира n примерни продукта на раздел от вече изтеглените страници (снимки, код, описание,
 * характеристики; смес „с цена“ / „при запитване“, различни категории). Раздел с < SAMPLE_MIN
 * изтеглени продукта се допълва с до SAMPLE_FILL_MAX нови страници (освен с --offline).
 */
async function pickSamples(parsed: ParsedItem[], allItems: RawItem[], n: number): Promise<ParsedItem[]> {
  const have = new Set(parsed.map((p) => p.oldId));
  const bySec = new Map<SectionId, ParsedItem[]>(sections.map((s) => [s.id, []]));
  for (const p of parsed) bySec.get(sectionOfItem(p) as SectionId)?.push(p);
  const samples: Record<string, { cached: number; fetchedExtra: number; selected: number }> = {};

  for (const s of sections) {
    const list = bySec.get(s.id)!;
    const cached = list.length;
    let fetchedExtra = 0;
    if (list.length < SAMPLE_MIN && !OFFLINE) {
      const candidates = diversify(
        allItems.filter((it) => !have.has(it.oldId) && sectionOfItem(it) === s.id),
        (it) => [...it.listedIn][0] ?? "",
      ).slice(0, SAMPLE_FILL_MAX);
      networkAllowed = true;
      for (const raw of candidates) {
        if (list.length >= n) break;
        fetchedExtra++;
        const p = await scrapeItem(raw);
        if (p) list.push(p);
      }
      networkAllowed = false;
      if (candidates.length) console.log(`Раздел ${s.id}: допълнени ${fetchedExtra} страници`);
    }
    const leafOf = (p: ParsedItem) => p.breadcrumb.at(-1)?.id ?? "";
    const byScore = (a: ParsedItem, b: ParsedItem) => sampleScore(b) - sampleScore(a) || Number(a.oldId) - Number(b.oldId);
    const priced = diversify(list.filter((p) => p.price).sort(byScore), leafOf);
    const onRequest = diversify(list.filter((p) => !p.price).sort(byScore), leafOf);
    const wantOnRequest = priced.length ? Math.min(onRequest.length, Math.max(1, Math.floor(n / 3))) : onRequest.length;
    const chosen = [...onRequest.slice(0, wantOnRequest), ...priced.slice(0, n - wantOnRequest)];
    for (const p of onRequest.slice(wantOnRequest)) if (chosen.length < n) chosen.push(p);
    bySec.set(s.id, chosen);
    samples[s.id] = { cached, fetchedExtra, selected: chosen.length };
    if (chosen.length < SAMPLE_MIN) warn(`Раздел ${s.id}: само ${chosen.length} примерни продукта (под ${SAMPLE_MIN})`);
  }
  (report as Record<string, unknown>).samples = samples;
  return sections.flatMap((s) => bySec.get(s.id)!);
}

// ───────────────────────── главна програма ─────────────────────────

async function main() {
  const t0 = Date.now();
  await mkdir(CACHE_DIR, { recursive: true });
  await mkdir(DATA_DIR, { recursive: true });
  await loadRobots();

  // 0) откриване: sitemap.xml (ако някога се появи) — сега сайтът връща 404
  const sm = await fetchPage(`${ORIGIN}/sitemap.xml`);
  const sitemapOk = !!sm && sm.status === 200 && /<urlset|<sitemapindex/.test(sm.body);
  report.approach = sitemapOk
    ? "sitemap.xml + HTML"
    : "HTML обхождане: меню → категории (с пагинация) → продукти; JSON-LD Product от всеки продукт. Няма sitemap.xml (404) и няма публично JSON API (собствена CMS).";
  if (sitemapOk) warn("Сайтът вече има sitemap.xml — обмислете да го ползвате за откриване.");

  // 1) начална страница → дърво на категориите
  const $home = await fetchHtml(`${ORIGIN}/`);
  if (!$home) throw new Error("Началната страница не се зареди.");
  parseNav($home);
  collectTileImages($home);
  const $products = await fetchHtml(`${ORIGIN}/bg/4/produkti.htm`);
  if ($products) collectTileImages($products);
  // други /bg/<id>/ връзки от началната страница (напр. промо страници)
  $home("main a, #site a").each((_, a) => {
    const p = pathOf($home(a).attr("href") ?? "");
    const m = p.match(CAT_RE);
    if (m && !m[2] && !categories.has(m[1]) && m[1] !== "4" && !pageCandidates.has(m[1])) {
      pageCandidates.set(m[1], { path: p, name: text($home(a).text()), order: 100 + pageCandidates.size });
    }
  });
  console.log(`Категории от менюто: ${categories.size}; кандидати за страници: ${pageCandidates.size}`);

  // 2) страници (и откриване на допълнителни „списъчни“ страници, напр. Промоции)
  const pages: RawPage[] = [];
  for (const [id, cand] of [...pageCandidates].sort((a, b) => a[1].order - b[1].order)) {
    if (id === "75") continue; // блогът се обработва отделно
    const res = await scrapePage(id, cand);
    if (res === "listing") {
      categories.set(id, {
        oldId: id,
        name: cand.name,
        path: cand.path,
        parentOldId: null,
        order: 1000 + categories.size,
        listing: true,
        itemIds: new Set(),
        pageCount: 0,
        fromNav: false,
      });
    } else if (res) pages.push(res);
  }

  // 3) категории
  let i = 0;
  // най-дълбоките категории първо (виж пестенето на страници в crawlCategory)
  const depth = (c: RawCategory) => {
    let d = 0;
    for (let p = c.parentOldId; p; p = categories.get(p)?.parentOldId ?? null) d++;
    return d;
  };
  for (const cat of [...categories.values()].sort((a, b) => depth(b) - depth(a))) {
    i++;
    process.stdout.write(`\rКатегории ${i}/${categories.size}   `);
    await crawlCategory(cat);
  }
  console.log(`\nУникални продукти в списъците: ${items.size}`);

  // 3б) нови продукти от стария сайт (--add): влизат в списъците на своите категории; само техните страници се теглят
  const added = new Set<string>();
  const emptyAdded: string[] = [];
  if (ADD) {
    for (const extra of JSON.parse(await readFile(ADD, "utf8")) as { oldId: string; path: string; listedIn: string[] }[]) {
      if (!ITEM_RE.test(extra.path) || items.has(extra.oldId)) continue;
      const listedIn = extra.listedIn.filter((id) => categories.has(id));
      if (!listedIn.length) { warn(`Нов продукт ${extra.oldId}: няма позната категория (${extra.listedIn.join(", ")}) — пропуснат`); continue; }
      items.set(extra.oldId, { oldId: extra.oldId, path: extra.path, listedIn: new Set(listedIn) });
      for (const id of listedIn) for (let c = categories.get(id); c; c = c.parentOldId ? categories.get(c.parentOldId) : undefined) { c.itemIds.add(extra.oldId); items.get(extra.oldId)!.listedIn.add(c.oldId); }
      added.add(extra.oldId);
    }
    console.log(`Нови продукти за внасяне: ${added.size}`);
  }

  // 4) продукти
  const allItems = [...items.values()].sort((a, b) => Number(a.oldId) - Number(b.oldId));
  const toFetch = LIMIT ? allItems.slice(0, LIMIT) : allItems;
  let parsed: ParsedItem[] = [];
  i = 0;
  for (const raw of toFetch) {
    i++;
    if (i % 25 === 0 || i === toFetch.length) process.stdout.write(`\rПродукти ${i}/${toFetch.length}   `);
    // при --add мрежата е позволена само за страниците на новите продукти
    const wasAllowed = networkAllowed;
    if (added.has(raw.oldId)) networkAllowed = true;
    const p = await scrapeItem(raw);
    networkAllowed = wasAllowed;
    // нов продукт, чиято страница на стария сайт е празна (връща началната): не се внася
    if (p && added.has(raw.oldId) && !p.images.length && !p.descriptionHtml && Object.keys(p.attributes).length === 0) { emptyAdded.push(raw.oldId); continue; }
    if (p) parsed.push(p);
  }
  console.log("");
  if (ADD) console.log(`Внесени нови продукти: ${added.size - emptyAdded.length}; с празна страница на стария сайт (не са внесени): ${emptyAdded.length}${emptyAdded.length ? ` (${emptyAdded.join(", ")})` : ""}`);

  // пълният списък с открити продукти — за по-късното пълно изтегляне (не е за сайта)
  const parsedNow = new Set(parsed.map((p) => p.oldId));
  await writeFile(
    path.join(CACHE_DIR, "product-index.json"),
    JSON.stringify(
      allItems.map((it) => ({ oldId: it.oldId, url: abs(it.path), listedIn: [...it.listedIn], cached: parsedNow.has(it.oldId) })),
      null,
      1,
    ),
  );
  report.counts.productPagesCached = parsed.length;

  if (SAMPLES !== undefined) parsed = await pickSamples(parsed, allItems, SAMPLES);

  // категории, които се появяват само в „трохите“ на продуктите
  for (const p of parsed) {
    let parent: string | null = null;
    for (const [idx, b] of p.breadcrumb.entries()) {
      if (!categories.has(b.id)) {
        warn(`Категория ${b.id} „${b.name}“ е само в трохите на продукт ${p.oldId} — добавена`);
        categories.set(b.id, {
          oldId: b.id, name: b.name, path: b.path, parentOldId: parent, order: 2000 + idx, listing: true,
          itemIds: new Set(), pageCount: 0, fromNav: false,
        });
      }
      parent = b.id;
    }
  }

  // 5) блог
  const rawPosts = await scrapeBlog();

  // ───────── сглобяване ─────────
  const catId = (oldId: string) => `cat-${oldId}`;
  const prodId = (oldId: string) => `item-${oldId}`;

  // уникални адреси на категориите
  const catSlug = new Map<string, string>();
  const usedCatSlugs = new Set<string>();
  for (const c of [...categories.values()].sort((a, b) => a.order - b.order)) {
    let s = slugify(sentenceCase(c.name)) || `kategoria-${c.oldId}`;
    if (usedCatSlugs.has(s) && c.parentOldId) s = `${catSlug.get(c.parentOldId)}-${s}`;
    if (usedCatSlugs.has(s)) s = `${s}-${c.oldId}`;
    usedCatSlugs.add(s);
    catSlug.set(c.oldId, s);
  }
  const catHref = (oldId: string): string => {
    const chain: string[] = [];
    let c = categories.get(oldId);
    while (c) {
      chain.unshift(catSlug.get(c.oldId)!);
      c = c.parentOldId ? categories.get(c.parentOldId) : undefined;
    }
    const sec = sectionOf(oldId);
    const base = sec ? sections.find((s) => s.id === sec)!.href : "/kategorii";
    return `${base}/${chain.join("/")}`;
  };

  // уникални адреси на продуктите: при съвпадение всички засегнати получават -<стар id>
  const baseSlugs = parsed.map((p) => slugify(p.name) || `produkt-${p.oldId}`);
  const slugCount = new Map<string, number>();
  baseSlugs.forEach((s) => slugCount.set(s, (slugCount.get(s) ?? 0) + 1));
  const prodSlug = new Map<string, string>();
  parsed.forEach((p, idx) => {
    const s = baseSlugs[idx];
    prodSlug.set(p.oldId, slugCount.get(s)! > 1 ? `${s}-${p.oldId}` : s);
  });
  const dupSlugs = [...slugCount].filter(([, n]) => n > 1).length;
  if (dupSlugs) warn(`${dupSlugs} продуктови имена се повтарят — към адреса им е добавен старият id`);

  // блог и страници
  const postSlug = new Map<string, string>();
  const usedPostSlugs = new Set<string>();
  for (const p of rawPosts) {
    let s = slugify(p.title) || `statia-${p.oldId}`;
    if (usedPostSlugs.has(s)) s = `${s}-${p.oldId}`;
    usedPostSlugs.add(s);
    postSlug.set(p.oldId, s);
  }
  const pageSlug = new Map<string, string>();
  const pageHref = new Map<string, string>();
  for (const p of pages) {
    const s = MAIN_PAGE_SLUGS[p.oldId] ?? (slugify(p.title) || `stranitsa-${p.oldId}`);
    pageSlug.set(p.oldId, s);
    pageHref.set(p.oldId, MAIN_PAGE_SLUG_SET.has(s) ? `/${s}` : `/stranitsi/${s}`);
  }

  // карта стар път → нов адрес (за пренасочвания и за връзки в текстовете)
  const oldToNew = new Map<string, string>();
  const unresolvedLinks = new Set<string>();
  for (const c of categories.values()) if (c.listing) oldToNew.set(`cat:${c.oldId}`, catHref(c.oldId));
  for (const p of parsed) oldToNew.set(`item:${p.oldId}`, `/produkti/${prodSlug.get(p.oldId)}`);
  for (const p of rawPosts) oldToNew.set(`blog:${p.oldId}`, `/blog/${postSlug.get(p.oldId)}`);
  for (const p of pages) oldToNew.set(`cat:${p.oldId}`, pageHref.get(p.oldId)!);
  oldToNew.set("cat:4", "/");
  oldToNew.set("cat:75", "/blog");

  const resolveOld = (p: string): string | undefined => {
    const d = safeDecode(p);
    if (d === "/" || d === "/bg" || d === "/bg/" || d === "/bg/index.htm") return "/";
    let m = d.match(ITEM_RE);
    if (m) return oldToNew.get(`item:${m[1]}`);
    m = d.match(BLOG_RE);
    if (m) return oldToNew.get(`blog:${m[1]}`);
    m = d.match(/^\/bg\/manufacturer\/(\d+)\//);
    if (m) return oldToNew.get(`cat:${m[1]}`);
    m = d.match(CAT_RE);
    if (m) return oldToNew.get(`cat:${m[1]}`);
    return undefined;
  };
  const mapLink: LinkMapper = (url) => {
    const u = new URL(url);
    if (!/(^|\.)m2-bg\.com$/.test(u.hostname)) return url;
    if (u.pathname.startsWith("/img/") || u.pathname.startsWith("/_s/") || u.pathname.startsWith("/files/")) return url;
    const to = resolveOld(u.pathname);
    if (to) return to + (u.hash || "");
    unresolvedLinks.add(u.pathname);
    return url;
  };

  // категории
  const outCategories: Category[] = [...categories.values()]
    .filter((c) => c.listing)
    .sort((a, b) => a.order - b.order)
    .map((c, idx) => {
      const sec = sectionOf(c.oldId);
      if (!sec) report.unmappedCategories.push({ id: catId(c.oldId), name: sentenceCase(c.name), sourceUrl: abs(c.path) });
      const cat: Category = {
        id: catId(c.oldId),
        slug: catSlug.get(c.oldId)!,
        name: sentenceCase(c.name),
        parentId: c.parentOldId ? catId(c.parentOldId) : null,
        sectionId: sec,
        sourceUrl: abs(c.path),
        order: idx,
      };
      if (c.description) {
        const d = cleanHtml(c.description, mapLink);
        if (htmlToText(d)) cat.description = d;
      }
      const img = tileImages.get(c.oldId);
      if (img) cat.image = img;
      return cat;
    });
  const knownCatIds = new Set(outCategories.map((c) => c.id));

  // продукти
  const parsedIds = new Set(parsed.map((p) => p.oldId));
  // Промоция: продуктът е в „Промоции“ (36) или „Разпродажба“ (284), или името започва с „ПРОМО“ (решение 7, Фаза 2).
  const PROMO_CATS = new Set(["36", "284"]);
  const isPromo = (p: ParsedItem) =>
    [...(items.get(p.oldId)?.listedIn ?? [])].some((c) => PROMO_CATS.has(c)) || /(^|\s)ПРОМО(\s|$)/i.test(p.name);
  const outProducts: Product[] = parsed.map((p) => {
    const leaf = p.breadcrumb.at(-1)?.id ?? [...(items.get(p.oldId)?.listedIn ?? [])][0];
    if (!p.breadcrumb.length) warn(`Продукт ${p.oldId}: няма трохи — категорията е взета от списъка`);
    const categoryId = leaf ? catId(leaf) : "";
    if (!knownCatIds.has(categoryId)) warn(`Продукт ${p.oldId}: непозната категория ${categoryId}`);
    const product: Product = {
      id: prodId(p.oldId),
      slug: prodSlug.get(p.oldId)!,
      code: p.code,
      name: p.name,
      ...(p.brand ? { brand: p.brand } : {}),
      categoryId,
      sectionId: leaf ? sectionOf(leaf) : null,
      images: p.images,
      description: cleanHtml(p.descriptionHtml, mapLink),
      price: p.price,
      ...(p.oldPrice ? { oldPrice: p.oldPrice } : {}),
      ...(p.secondaryPrice ? { secondaryPrice: p.secondaryPrice } : {}),
      ...(isPromo(p) ? { isPromo: true } : {}),
      listedIn: [...(items.get(p.oldId)?.listedIn ?? [])].map(catId),
      availability: p.availability,
      attributes: p.attributes,
      ...(p.relatedOldIds.some((r) => parsedIds.has(r))
        ? { relatedIds: p.relatedOldIds.filter((r) => parsedIds.has(r)).map(prodId) }
        : {}),
      sourceUrl: abs(p.path),
    };
    if (!product.images.length) warn(`Продукт ${p.oldId}: няма снимки`);
    return product;
  });

  // блог
  const posts: Post[] = rawPosts.map((p) => {
    const content = cleanHtml(p.contentHtml, mapLink);
    const $c = cheerio.load(`<div>${content}</div>`);
    const imgs = $c("img").toArray().map((el) => $c(el).attr("src")!).filter(Boolean);
    return {
      id: `post-${p.oldId}`,
      slug: postSlug.get(p.oldId)!,
      title: p.title,
      date: p.date,
      excerpt: p.excerpt,
      content,
      ...(imgs[0] || p.listImage ? { image: imgs[0] ?? p.listImage } : {}),
      images: imgs,
      ...(p.faq ? { faq: p.faq } : {}),
      sourceUrl: abs(encodeURI(p.path)),
    };
  });

  // страници
  const outPages: SitePage[] = pages.map((p) => {
    const content = cleanHtml(p.contentHtml, mapLink);
    const $c = cheerio.load(`<div>${content}</div>`);
    return {
      id: `page-${p.oldId}`,
      slug: pageSlug.get(p.oldId)!,
      title: p.title,
      content,
      images: $c("img").toArray().map((el) => $c(el).attr("src")!).filter(Boolean),
      sourceUrl: abs(p.path),
    };
  });

  // ───────── пренасочвания ─────────
  const redirects: Redirect[] = [];
  const seenFrom = new Set<string>();
  const add = (from: string, to: string) => {
    if (!to || from === to || seenFrom.has(from)) return;
    seenFrom.add(from);
    redirects.push({ from, to });
  };
  add("/bg", "/");
  // „/bg/“ не се добавя: Next първо маха наклонената черта в края (308 → /bg), после /bg → /.
  add("/bg/index.htm", "/");
  add("/bg/4/produkti.htm", "/");
  add("/bg/75/blog.htm", "/blog");
  for (const p of pages) for (const v of pathVariants(p.path)) add(v, pageHref.get(p.oldId)!);
  for (const c of [...categories.values()].filter((c) => c.listing).sort((a, b) => a.order - b.order)) {
    const to = catHref(c.oldId);
    const m = c.path.match(CAT_RE)!;
    for (const v of pathVariants(c.path)) add(v, to);
    // пагинация: /bg/38/2/laminat.htm → първата страница на категорията
    add(`/bg/${c.oldId}/:page(\\d+)/${m[3]}.htm`, to);
    add(`/bg/manufacturer/${c.oldId}/${m[3]}.htm`, to);
  }
  // в режим „примери“ продуктите нямат пренасочвания — те идват след пълното изтегляне
  if (SAMPLES === undefined) for (const p of parsed) for (const v of pathVariants(p.path)) add(v, `/produkti/${prodSlug.get(p.oldId)}`);
  for (const p of rawPosts) for (const v of pathVariants(p.path)) add(v, `/blog/${postSlug.get(p.oldId)}`);

  // проверки: без вериги и без самопренасочване
  const fromSet = new Set(redirects.map((r) => r.from));
  for (const r of redirects) {
    if (fromSet.has(r.to)) warn(`Верига на пренасочване: ${r.from} → ${r.to}`);
  }

  // ───────── запис ─────────
  const write = (file: string, data: unknown) => writeFile(path.join(DATA_DIR, file), JSON.stringify(data, null, 2) + "\n");
  await write("categories.source.json", outCategories); // подредбата за сайта: npm run catalog → data/categories.json
  await write("products.json", outProducts);
  await write("posts.json", posts);
  await write("pages.json", outPages);
  await write("redirects.json", redirects);

  if (unknownUnits.size) warn(`Непознати мерни единици (оставени както са): ${JSON.stringify(Object.fromEntries(unknownUnits))}`);
  if (unresolvedLinks.size)
    warn(`Вътрешни връзки в текстовете без нов адрес (оставени към m2-bg.com): ${[...unresolvedLinks].slice(0, 30).join(", ")}${unresolvedLinks.size > 30 ? " …" : ""}`);
  if (packPrices.count)
    warn(`${packPrices.count} продукта показват и втора цена (за пакет или брой) — пази се в secondaryPrice.`);

  const avail: Record<string, number> = {};
  outProducts.forEach((p) => (avail[p.availability] = (avail[p.availability] ?? 0) + 1));
  const perSection: Record<string, number> = {};
  outProducts.forEach((p) => (perSection[`products_${p.sectionId ?? "none"}`] = (perSection[`products_${p.sectionId ?? "none"}`] ?? 0) + 1));
  report.counts = {
    ...report.counts,
    ...perSection,
    redirectsProducts: redirects.filter((r) => r.from.startsWith("/bg/item/")).length,
    redirectsPosts: redirects.filter((r) => r.from.startsWith("/bg/blog-")).length,
    categories: outCategories.length,
    categoriesWithoutSection: report.unmappedCategories.length,
    productsListed: items.size,
    products: outProducts.length,
    productsWithPrice: outProducts.filter((p) => p.price).length,
    productsPriceOnRequest: outProducts.filter((p) => !p.price).length,
    productsDiscounted: outProducts.filter((p) => p.oldPrice).length,
    productsWithoutImages: outProducts.filter((p) => !p.images.length).length,
    productsWithoutSection: outProducts.filter((p) => !p.sectionId).length,
    images: outProducts.reduce((n, p) => n + p.images.length, 0),
    posts: posts.length,
    pages: outPages.length,
    redirects: redirects.length,
    ...Object.fromEntries(Object.entries(avail).map(([k, v]) => [`availability_${k}`, v])),
  };
  report.finishedAt = new Date().toISOString();
  report.durationSeconds = Math.round((Date.now() - t0) / 1000);
  await write("scrape-report.json", report);

  console.log("\nГотово:", JSON.stringify(report.counts, null, 2));
  console.log(`Заявки: ${report.requests.network} към сайта, ${report.requests.cache} от кеша; ${report.durationSeconds} s`);
  if (report.failedUrls.length) console.log(`Неуспешни адреси: ${report.failedUrls.length} (виж data/scrape-report.json)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
