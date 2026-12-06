/**
 * Автоматичната проверка „кои продукти могат да се пробват във визуализатора“ (без ръчен преглед).
 * Правилата са в lib/visualizer/tryable-rules.ts; тук се четат снимките и се записват готовите текстури.
 *
 *   npx tsx scripts/visualizer/tryable.ts            всички плочки, стенни пана, врати и санитария
 *   npx tsx scripts/visualizer/tryable.ts --sheets   и листове за преглед в D:/dev-cache/viz-check/
 *
 * Вход:  снимките на продуктите от кеша (scripts/visualizer/fetch-images.mjs → D:/dev-cache/product-images);
 *        за плочки и пана първо се пробва снимката на лицето от производителя, ако има такава в
 *        data/visualizer/maker-images.json (scripts/visualizer/fetch-maker-images.mjs → D:/dev-cache/maker-images)
 *        за санитарията първо се пробва снимката ОТПРЕД на точно този артикул от производителя, ако има такава в
 *        data/visualizer/fixture-images.json (fetch-maker-images.mjs fixtures; прегледани с очи)
 *        data/review/visualizer-tryable-reject.json: продукти, спрени при преглед на око (воден знак, надпис)
 * Изход: public/visualizer/materials/<вид>/<id>.webp, data/visualizer/materials.json и
 *        отчетът data/review/visualizer-tryable-report.json (минава или не и защо, за всеки продукт).
 * Подовете на дъски минават през отделната проверка (scripts/visualizer/floors.ts).
 */
import "../env-d";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { contentBox, cutoutCheck, flatCheck, sizeFromName, type Rgb } from "@/lib/visualizer/tryable-rules";
import type { Series, Variant } from "@/lib/catalog/types";

const ROOT = process.cwd();
const CACHES = ["D:/dev-cache/product-images", "D:/dev-cache/door-images"];
/** Снимки на лицето на точно този продукт от сайта на производителя: вариант → файл в кеша */
const MAKER_CACHE = "D:/dev-cache/maker-images";
const MAKER = path.join(ROOT, "data/visualizer/maker-images.json");
/** Санитария: снимка отпред на точно този артикул от сайта на производителя (вариант → файл в кеша) */
const FIXTURE_MAKER = path.join(ROOT, "data/visualizer/fixture-images.json");
const OUT = path.join(ROOT, "public/visualizer/materials");
const DATA = path.join(ROOT, "data/visualizer/materials.json");
/** Продукти, отхвърлени при преглед на око (воден знак, надпис): автоматичната проверка не ги хваща, прегледът ги спира */
const REJECT = path.join(ROOT, "data/review/visualizer-tryable-reject.json");
const REPORT = path.join(ROOT, "data/review/visualizer-tryable-report.json");
const SHEETS = "D:/dev-cache/viz-check";
const TILE_ROOT = "cat-106", WALL_ROOT = "cat-62", DOOR_ROOT = "cat-70";
const ZONES: Record<string, "basin" | "toilet" | undefined> = { "cat-348": "basin", "cat-347": "toilet", "cat-337": "toilet", "cat-338": undefined, "cat-342": undefined, "cat-343": undefined };
/** Полето около изрязаната снимка (част от страната): нужно е за меката сянка */
const CUTOUT_PAD = 0.08;

type Kind = "tile" | "panel" | "door" | "fixture";
interface Entry {
  type: Kind;
  src: string;
  widthMm?: number;
  heightMm?: number;
  grout?: [number, number, number];
  floor?: boolean;
  /** снимката е мостра от повърхността, не цяла плочка: ширина ÷ височина на мострата */
  sample?: number;
  ratio?: number;
  zone?: "basin" | "toilet";
  /** санитарията е снимана точно отпред (снимката е от производителя) */
  front?: boolean;
  /** продуктът е комплект шкаф с умивалник (по името в данните) и снимката показва целия комплект */
  set?: boolean;
}
interface Row {
  id: string; type: Kind; name: string; ok: boolean; reason?: string; image?: string; metrics?: Record<string, number>;
  /** снимката от производителя не мина (и защо); тогава се пробват нашите */
  maker?: string;
}
type Loaded = Rgb & { data: Buffer; fullW: number; fullH: number };

const cached = (url: string) => {
  const file = url.split("/").pop()!;
  return CACHES.map((d) => path.join(d, file)).find((p) => existsSync(p));
};

async function rgb(file: string, max: number): Promise<Loaded> {
  const meta = await sharp(file).metadata();
  const { data, info } = await sharp(file).flatten({ background: "#ffffff" }).removeAlpha().toColourspace("srgb")
    .resize(max, max, { fit: "inside", withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data, fullW: meta.width ?? info.width, fullH: meta.height ?? info.height };
}

function crop(img: Loaded, x: number, y: number, w: number, h: number): Buffer {
  const data = Buffer.alloc(w * h * 3);
  for (let r = 0; r < h; r++) img.data.copy(data, r * w * 3, ((y + r) * img.width + x) * 3, ((y + r) * img.width + x + w) * 3);
  return data;
}

/** Плочка или пано: плоска снимка със съвпадащо отношение на страните → текстура с истински размер */
async function flat(file: string, widthMm: number, lengthMm: number, out: string) {
  const img = await rgb(file, 400);
  if (img.fullW < 300 || img.fullH < 300) return { ok: false, reason: "снимката е твърде малка", metrics: {} };
  const box = contentBox(img);
  if (!box) return { ok: false, reason: "празна снимка", metrics: {} };
  if (box.w * box.h < img.width * img.height * 0.3) return { ok: false, reason: "плочката е малка част от снимката", metrics: {} };
  const scale = Math.min(1, 256 / Math.max(box.w, box.h));
  const small = await sharp(crop(img, box.x, box.y, box.w, box.h), { raw: { width: box.w, height: box.h, channels: 3 } })
    .resize(Math.max(8, Math.round(box.w * scale)), Math.max(8, Math.round(box.h * scale)), { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const pixels = { width: small.info.width, height: small.info.height, data: small.data };
  let check = flatCheck(pixels, widthMm / lengthMm);
  let sample = false;
  if (!check.ok && check.reason?.startsWith("отношението") && box.w * box.h > img.width * img.height * 0.9 && Math.min(img.fullW, img.fullH) >= 400) {
    // плоска снимка, но не на цяла плочка: мостра от повърхността (шарката е истинска, размерът на плочката идва от данните)
    const first = check;
    check = flatCheck(pixels, null);
    sample = check.ok;
    if (!check.ok) return { ...first, metrics: { ...first.metrics, ...check.metrics } };
  }
  if (!check.ok) return check;
  // изрязва се от оригинала, малко навътре от ръба (сянката и фаската по края не влизат в текстурата)
  const k = img.fullW / img.width;
  const inset = Math.max(1, Math.round(Math.min(box.w, box.h) * 0.012));
  const region = {
    left: Math.round((box.x + inset) * k), top: Math.round((box.y + inset) * k),
    width: Math.max(8, Math.round((box.w - 2 * inset) * k)), height: Math.max(8, Math.round((box.h - 2 * inset) * k)),
  };
  region.width = Math.min(region.width, img.fullW - region.left);
  region.height = Math.min(region.height, img.fullH - region.top);
  const r = box.w / box.h, ratio = widthMm / lengthMm;
  const upright = sample || Math.abs(Math.log(r / ratio)) <= Math.abs(Math.log(r * ratio));
  const [w, h] = upright ? [widthMm, lengthMm] : [lengthMm, widthMm];
  const long = Math.max(w, h) / Math.min(w, h) > 3 ? 768 : 448;
  const texture = await sharp(file).flatten({ background: "#ffffff" }).removeAlpha().extract(region).resize(long, long, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  await sharp(texture).webp({ quality: 80 }).toFile(out);
  const mean = await sharp(texture).resize(1, 1, { fit: "fill" }).raw().toBuffer();
  return { ...check, widthMm: w, heightMm: h, sample: sample ? +(region.width / region.height).toFixed(4) : undefined, grout: [mean[0], mean[1], mean[2]].map((v) => Math.round(v * 0.74)) as [number, number, number] };
}

/** Врата или санитария: един предмет на бял фон → изрязана снимка с прозрачен фон и поле около нея */
async function cutout(file: string, kind: "door" | "fixture", out: string) {
  const img = await rgb(file, kind === "door" ? 640 : 512);
  if (Math.max(img.fullW, img.fullH) < 300) return { ok: false, reason: "снимката е твърде малка", metrics: {} };
  const check = cutoutCheck(img, kind);
  if (!check.ok || !check.alpha || !check.box) return { ok: false, reason: check.reason, metrics: check.metrics };
  const { box, alpha } = check;
  const W = img.width;
  // ръбът се прибира с един пиксел (без бял кант) и се омекотява
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= box.w || y >= box.h ? 0 : alpha[(box.y + y) * W + box.x + x]);
  const eroded = new Uint8Array(box.w * box.h);
  for (let y = 0; y < box.h; y++)
    for (let x = 0; x < box.w; x++) eroded[y * box.w + x] = Math.min(at(x, y), at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1));
  const rgba = Buffer.alloc(box.w * box.h * 4);
  for (let y = 0; y < box.h; y++)
    for (let x = 0; x < box.w; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < box.w && yy < box.h) sum += eroded[yy * box.w + xx];
        }
      const s = ((box.y + y) * W + box.x + x) * 3, d = (y * box.w + x) * 4;
      rgba[d] = img.data[s];
      rgba[d + 1] = img.data[s + 1];
      rgba[d + 2] = img.data[s + 2];
      rgba[d + 3] = Math.round(sum / 9);
    }
  const padX = Math.round((box.w * CUTOUT_PAD) / (1 - 2 * CUTOUT_PAD)), padY = Math.round((box.h * CUTOUT_PAD) / (1 - 2 * CUTOUT_PAD));
  await sharp(rgba, { raw: { width: box.w, height: box.h, channels: 4 } })
    .extend({ top: padY, bottom: padY, left: padX, right: padX, background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .webp({ quality: 84, alphaQuality: 90 }).toFile(out);
  return { ok: true, metrics: check.metrics, ratio: +(box.w / box.h).toFixed(4) };
}

/**
 * Санитария от производителя: рендер с прозрачен фон (TIFF, често CMYK) → същата изрязана снимка с поле, без
 * търсене на белия фон. Снимка без прозрачност (JPEG на бял фон) минава през обичайното изрязване.
 */
async function makerCutout(file: string, out: string) {
  const { data, info } = await sharp(file).toColourspace("srgb").ensureAlpha()
    .resize(640, 640, { fit: "inside", withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels;
  let ring = 0, clear = 0, x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const a = data[(y * W + x) * C + 3];
      if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3) {
        ring++;
        if (a < 8) clear++;
      }
      if (a >= 16) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  if (clear < ring * 0.97 || x1 < 0) return cutout(file, "fixture", out);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  if (bw < W * 0.25 && bh < H * 0.25) return { ok: false, reason: "предметът е твърде малък в снимката", metrics: {} };
  const rgba = Buffer.alloc(bw * bh * 4);
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      const s = ((y0 + y) * W + x0 + x) * C, d = (y * bw + x) * 4;
      for (let c = 0; c < 4; c++) rgba[d + c] = data[s + c];
    }
  const padX = Math.round((bw * CUTOUT_PAD) / (1 - 2 * CUTOUT_PAD)), padY = Math.round((bh * CUTOUT_PAD) / (1 - 2 * CUTOUT_PAD));
  await sharp(rgba, { raw: { width: bw, height: bh, channels: 4 } })
    .extend({ top: padY, bottom: padY, left: padX, right: padX, background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .webp({ quality: 86, alphaQuality: 92 }).toFile(out);
  return { ok: true, metrics: { alpha: 1 }, ratio: +(bw / bh).toFixed(4) };
}

/** Комплект шкаф с умивалник (по името): на снимката трябва да се вижда целият комплект, не само умивалникът */
const isSet = (categoryId: string, name: string) => categoryId === "cat-342" && /умивалник|мивка/i.test(name) && /шкаф|мебел|модул/i.test(name);
/** Отношение на страните над това е само умивалникът (широк и нисък), без шкафа под него */
const SET_MAX_RATIO = 1.35;

async function sheet(name: string, files: string[]) {
  const cols = 10, tw = 150, th = 170, per = 60;
  for (let page = 0; page * per < files.length && page < 5; page++) {
    const part = files.slice(page * per, page * per + per);
    const tiles = await Promise.all(part.map(async (file, i) => ({
      input: await sharp(file).flatten({ background: "#ffffff" }).resize(tw - 6, th - 6, { fit: "contain", background: "#bbbbbb" }).png().toBuffer(),
      left: (i % cols) * tw + 3, top: Math.floor(i / cols) * th + 3,
    })));
    await sharp({ create: { width: cols * tw, height: Math.ceil(part.length / cols) * th, channels: 3, background: "#666666" } })
      .composite(tiles).jpeg({ quality: 78 }).toFile(path.join(SHEETS, `${name}-${page}.jpg`));
  }
}

async function main() {
  const sheets = process.argv.includes("--sheets");
  const { series } = JSON.parse(readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")) as { series: Series[] };
  const cats = JSON.parse(readFileSync(path.join(ROOT, "data/categories.json"), "utf8")) as { id: string; parentId?: string | null }[];
  const byId = new Map(cats.map((c) => [c.id, c]));
  const root = (id: string) => {
    let c = byId.get(id);
    while (c?.parentId) c = byId.get(c.parentId);
    return c?.id;
  };

  for (const kind of ["tile", "panel", "door", "fixture"]) {
    const dir = path.join(OUT, kind);
    mkdirSync(dir, { recursive: true });
    for (const f of readdirSync(dir)) rmSync(path.join(dir, f));
  }
  mkdirSync(path.dirname(REPORT), { recursive: true });
  if (sheets) mkdirSync(SHEETS, { recursive: true });

  const maker: Record<string, { file: string }> = existsSync(MAKER) ? JSON.parse(readFileSync(MAKER, "utf8")) : {};
  const fixtureMaker: Record<string, { file: string }> = existsSync(FIXTURE_MAKER) ? JSON.parse(readFileSync(FIXTURE_MAKER, "utf8")) : {};
  const rejected: Record<string, string> = existsSync(REJECT) ? JSON.parse(readFileSync(REJECT, "utf8")).items : {};
  const entries: Record<string, Entry> = {};
  const rows: Row[] = [];
  const seen: Record<string, string[]> = {};

  for (const s of series) {
    const r = root(s.categoryId);
    const kind: Kind | null = r === TILE_ROOT ? "tile" : r === WALL_ROOT ? "panel" : r === DOOR_ROOT ? "door" : s.categoryId in ZONES ? "fixture" : null;
    if (!kind) continue;
    for (const v of s.variants as Variant[]) {
      const row: Row = { id: v.id, type: kind, name: v.name || s.name, ok: false };
      rows.push(row);
      if (rejected[v.id]) { row.reason = `отхвърлен при преглед: ${rejected[v.id]}`; continue; }
      // кухненска мивка или цедка: не е санитария за стена в баня
      if (kind === "fixture" && /кухн|цедк/i.test(row.name)) { row.reason = "кухненска мивка или принадлежност: не се окачва на стена"; continue; }
      const set = kind === "fixture" && isSet(s.categoryId, row.name);
      const makerFile = (kind === "tile" || kind === "panel") && maker[v.id] ? maker[v.id].file : kind === "fixture" && fixtureMaker[v.id] ? fixtureMaker[v.id].file : null;
      const own = makerFile ? path.join(MAKER_CACHE, makerFile) : null;
      const first = own && existsSync(own) ? [own] : [];
      if (!v.images.length && !first.length) { row.reason = "няма снимка"; continue; }
      // санитария: първата снимка; при комплект до три, докато една покаже целия комплект
      const files = [...first, ...v.images.slice(0, kind === "tile" ? 4 : kind === "panel" ? 3 : kind === "door" ? 6 : set ? 3 : 1).map(cached).filter((f): f is string => !!f)];
      if (!files.length) { row.reason = "снимката не е свалена"; continue; }
      const out = path.join(OUT, kind, `${v.id}.webp`);
      const src = `/visualizer/materials/${kind}/${v.id}.webp`;
      let used: string | undefined;
      try {
        if (kind === "tile" || kind === "panel") {
          const named = sizeFromName(v.name || s.name) ?? sizeFromName(s.name);
          const size: [number, number] | null = v.format?.widthMm && v.format?.lengthMm ? [v.format.widthMm, v.format.lengthMm] : kind === "tile" ? named : null;
          if (!size || Math.min(...size) < 40) { row.reason = "няма размер в данните"; continue; }
          for (const file of files) {
            const res = await flat(file, size[0], size[1], out);
            row.metrics = res.metrics;
            row.image = file === own ? makerFile! : path.basename(file);
            if (res.ok && "widthMm" in res) {
              used = file;
              row.ok = true;
              row.reason = undefined;
              const text = `${s.name} ${s.description ?? ""}`.toLowerCase();
              entries[v.id] = { type: kind, src, widthMm: res.widthMm, heightMm: res.heightMm, grout: res.grout, sample: res.sample, floor: kind === "tile" && text.includes("гранитогрес") && !text.includes("фаянс") };
              break;
            }
            row.reason = res.reason;
          }
        } else {
          for (const file of files) {
            const res: { ok: boolean; reason?: string; metrics: Record<string, number>; ratio?: number } = file === own ? await makerCutout(file, out) : await cutout(file, kind, out);
            if (res.ok && set && (res.ratio ?? 0) > SET_MAX_RATIO) {
              res.ok = false;
              res.reason = "комплект шкаф с умивалник, а на снимката е само умивалникът";
            }
            if (file === own && !res.ok) row.maker = `${makerFile}: ${res.reason}`;
            if (row.reason === undefined || res.ok) {
              row.metrics = res.metrics;
              row.image = file === own ? makerFile! : path.basename(file);
              row.reason = res.reason;
            }
            if (res.ok && res.ratio) {
              row.ok = true;
              row.reason = undefined;
              entries[v.id] = { type: kind, src, ratio: res.ratio, zone: kind === "fixture" ? ZONES[s.categoryId] : undefined, front: file === own || undefined, set: set || undefined };
              used = file;
              break;
            }
          }
        }
        if (sheets) (seen[`${kind}-${row.ok ? (entries[v.id]?.sample ? "sample" : "pass") : "fail"}`] ??= []).push(used ?? (row.ok && row.image ? cached(row.image)! : files[0]));
      } catch (error) {
        row.ok = false;
        row.reason = `грешка при четене: ${(error as Error).message.slice(0, 60)}`;
      }
    }
  }

  const counts: Record<string, { total: number; pass: number; reasons: Record<string, number> }> = {};
  for (const row of rows) {
    const c = (counts[row.type] ??= { total: 0, pass: 0, reasons: {} });
    c.total++;
    if (row.ok) c.pass++;
    else c.reasons[row.reason ?? "?"] = (c.reasons[row.reason ?? "?"] ?? 0) + 1;
  }
  writeFileSync(DATA, `{\n${Object.entries(entries).map(([id, e]) => `${JSON.stringify(id)}: ${JSON.stringify(e)}`).join(",\n")}\n}\n`);
  const note = "Автоматична проверка за визуализатора (scripts/visualizer/tryable.ts). ok = продуктът може да се пробва.";
  writeFileSync(REPORT, `{\n"note": ${JSON.stringify(note)},\n"counts": ${JSON.stringify(counts, null, 1)},\n"items": [\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]\n}\n`);
  console.log(JSON.stringify(counts, null, 1));
  if (sheets) for (const [name, files] of Object.entries(seen)) await sheet(name, files);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
