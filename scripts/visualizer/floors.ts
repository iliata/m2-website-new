/**
 * Подове за визуализатора (решение 4, Фаза 4): от мострата на продукта се изрязват отделните дъски и се
 * събират в атлас. В стаята шейдърът ги редува на случаен принцип — няма повтаряща се снимка.
 *
 *   npm run visualizer:floors -- item-4041 item-1659     само тези варианти
 *   npm run visualizer:floors                            всички подове с размер на дъската
 *
 * Вход:  първата снимка на варианта (кешът D:/dev-cache/tone-images/<id>.webp, иначе се тегли от m2-bg.com)
 * Изход: public/visualizer/floors/<id>.webp + data/visualizer/floors.json (+ отчет в data/visualizer/floors-report.json)
 *
 * Прагът (решение 4): ≥ 0,35 px/мм; ≥ 4 парчета от ≥ 3 дъски; средният цвят на парчетата се различава от мострата
 * с ΔE ≤ 3. Под прага — не влиза. Влезлите се преглеждат и на око (data/review/visualizer-floors.json).
 */
import "../env-d";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp, { type OverlayOptions, type Sharp } from "sharp";
import { detectPlanks, pieces, type Gray } from "@/lib/visualizer/planks";
import type { FloorPlanks } from "@/lib/visualizer/types";
import type { Series, Variant } from "@/lib/catalog/types";

const ROOT = process.cwd();
const CACHE = "D:/dev-cache/tone-images";
const OUT_DIR = path.join(ROOT, "public/visualizer/floors");
const DATA = path.join(ROOT, "data/visualizer/floors.json");
const REPORT = path.join(ROOT, "data/visualizer/floors-report.json");

const MIN_PX_PER_MM = 0.35;
const MAX_PX_PER_MM = 1.5; // повече не се вижда в стаята, а атласът натежава
const MIN_PIECES = 6;
const MIN_STRIPS = 3;
/** обичайното парче трябва да е поне толкова пъти по-дълго, отколкото е широка дъската (иначе подът прилича на тъкан) */
const MIN_PIECE_RATIO = 1.5;
const MAX_DELTA_E = 3;
const PAD = 8;
const ATLAS_MAX_W = 4096;
/** Материали, които се редят като дъски или плочи (без мокет, спортни, первази …) */
const MATERIALS = new Set(["laminate", "parquet", "vinyl", "hybrid"]);

type Result = { id: string; name: string; ok: boolean; reason?: string; pxPerMm?: number; pieces?: number; strips?: number; deltaE?: number };

// ---------- цвят ----------
const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
function lab([r, g, b]: number[]): number[] {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const deltaE = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
async function meanRgb(img: Sharp): Promise<number[]> {
  const s = await img.stats();
  return s.channels.slice(0, 3).map((c: { mean: number }) => c.mean);
}

// ---------- вход ----------
async function source(v: Variant): Promise<Buffer | null> {
  const cached = path.join(CACHE, `${v.id}.webp`);
  if (existsSync(cached)) return readFileSync(cached);
  const url = v.images[0];
  if (!url) return null;
  await new Promise((r) => setTimeout(r, 1500));
  const res = await fetch(url, { headers: { "User-Agent": "m2-website-dev (visualizer floors)" } });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(cached, buf);
  return buf;
}

/** Без белите полета около мострата (снимките често са „contain“ на бяло) */
async function trimWhite(buf: Buffer): Promise<{ img: Buffer; width: number; height: number }> {
  const { data, info } = await sharp(buf).removeAlpha().trim({ background: "#ffffff", threshold: 12 }).toBuffer({ resolveWithObject: true });
  return { img: data, width: info.width, height: info.height };
}

// ---------- един вариант ----------
async function build(s: Series, v: Variant): Promise<{ result: Result; planks?: FloorPlanks }> {
  const name = `${s.name}${v.colorName ? ` ${v.colorName}` : ""}`;
  const fail = (reason: string, extra: Partial<Result> = {}) => ({ result: { id: v.id, name, ok: false, reason, ...extra } });
  const widthMm = v.format.widthMm;
  const lengthMm = v.format.lengthMm;
  if (!widthMm || !lengthMm) return fail("няма размер на дъската");
  const raw = await source(v);
  if (!raw) return fail("няма снимка");
  const { img, width, height } = await trimWhite(raw);

  // търсенето е на умалено сиво копие; рязането — на оригинала
  const sc = Math.min(1, 900 / Math.max(width, height));
  const W = Math.round(width * sc);
  const H = Math.round(height * sc);
  const { data } = await sharp(img).greyscale().resize(W, H).raw().toBuffer({ resolveWithObject: true });
  const gray: Gray = { width: W, height: H, data };
  const found = detectPlanks(gray);
  if (!found) return fail("не се виждат отделни дъски");
  const { layout, oriented } = found;
  const pxPerMm = layout.stripPx / sc / widthMm;
  // парче под 15 см (или под половин дъска при къси дъски) не става
  const ps = pieces(oriented, layout, Math.round(Math.min(150, lengthMm * 0.5) * pxPerMm * sc));
  const strips = new Set(ps.map((p) => p.strip)).size;
  const base = { pxPerMm: +pxPerMm.toFixed(2), pieces: ps.length, strips };
  if (pxPerMm < MIN_PX_PER_MM) return fail("ниска резолюция за реалния размер", base);
  if (ps.length < MIN_PIECES || strips < MIN_STRIPS) return fail("твърде малко различни дъски (би се видяло повторение)", base);
  const ratios = ps.map((p) => (p.y1 - p.y0) / Math.max(1, p.x1 - p.x0)).sort((a, b) => a - b);
  if (ratios[ratios.length >> 1] < MIN_PIECE_RATIO) return fail("парчетата са по-къси от дъска (мострата е твърде малка)", base);

  // ---------- парчетата от оригинала, дължината по x ----------
  const outPxPerMm = Math.min(pxPerMm, MAX_PX_PER_MM);
  const rowH = Math.round(widthMm * outPxPerMm); // височина на ред в атласа = ширината на дъската
  const crops: { buf: Buffer; w: number; lengthMm: number }[] = [];
  for (const p of ps) {
    // в ориентираното изображение x е по ширината, y по дължината
    const rect = layout.vertical
      ? { left: p.x0, top: p.y0, width: p.x1 - p.x0, height: p.y1 - p.y0 }
      : { left: p.y0, top: p.x0, width: p.y1 - p.y0, height: p.x1 - p.x0 };
    const r = {
      left: Math.floor(rect.left / sc),
      top: Math.floor(rect.top / sc),
      width: Math.max(1, Math.floor(rect.width / sc)),
      height: Math.max(1, Math.floor(rect.height / sc)),
    };
    r.width = Math.min(r.width, width - r.left);
    r.height = Math.min(r.height, height - r.top);
    let piece = sharp(img).extract(r);
    if (layout.vertical) piece = sharp(await piece.toBuffer()).rotate(90);
    const lengthPx = layout.vertical ? r.height : r.width;
    const pieceLengthMm = lengthPx / pxPerMm;
    const w = Math.round(pieceLengthMm * outPxPerMm);
    const buf = await sharp(await piece.toBuffer())
      .resize(w, rowH, { fit: "fill" })
      .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, extendWith: "copy" })
      .toBuffer();
    crops.push({ buf, w, lengthMm: pieceLengthMm });
  }

  // ---------- рафтове ----------
  crops.sort((a, b) => b.w - a.w);
  const shelf = rowH + 2 * PAD;
  const atlasW = Math.min(ATLAS_MAX_W, Math.max(...crops.map((c) => c.w + 2 * PAD)));
  const placed: FloorPlanks["pieces"] = [];
  const comps: OverlayOptions[] = [];
  let x = 0;
  let y = 0;
  for (const c of crops) {
    if (x + c.w + 2 * PAD > atlasW) {
      x = 0;
      y += shelf;
    }
    comps.push({ input: c.buf, left: x, top: y });
    placed.push({ x: x + PAD, y: y + PAD, w: c.w, h: rowH, lengthMm: +c.lengthMm.toFixed(1) });
    x += c.w + 2 * PAD;
  }
  const atlasH = y + shelf;
  const atlas = sharp({ create: { width: atlasW, height: atlasH, channels: 3, background: "#808080" } }).composite(comps);
  const atlasBuf = await atlas.webp({ quality: 90 }).toBuffer();

  // ---------- цветът: парчетата срещу цялата мостра ----------
  const piecesMean = lab(
    (await Promise.all(crops.map((c) => meanRgb(sharp(c.buf))))).reduce(
      (acc, m, i) => acc.map((a, k) => a + (m[k] * crops[i].w) / crops.reduce((t, cc) => t + cc.w, 0)),
      [0, 0, 0],
    ),
  );
  const swatchMean = lab(await meanRgb(sharp(img)));
  const dE = +deltaE(piecesMean, swatchMean).toFixed(2);
  if (dE > MAX_DELTA_E) return fail("цветът на изрязаното се различава от мострата", { ...base, deltaE: dE });

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(path.join(OUT_DIR, `${v.id}.webp`), atlasBuf);
  const meanRgbVal = await meanRgb(sharp(atlasBuf));
  return {
    result: { id: v.id, name, ok: true, ...base, deltaE: dE },
    planks: {
      atlas: `/visualizer/floors/${v.id}.webp`,
      atlasSize: [atlasW, atlasH],
      widthMm,
      lengthMm,
      mmPerPx: +(1 / outPxPerMm).toFixed(4),
      pattern: "straight",
      pieces: placed,
      meanRgb: meanRgbVal.map((c) => Math.round(c)) as [number, number, number],
    },
  };
}

async function main() {
  const only = new Set(process.argv.slice(2));
  const { series } = JSON.parse(readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")) as { series: Series[] };
  const existing: Record<string, FloorPlanks> = existsSync(DATA) ? JSON.parse(readFileSync(DATA, "utf8")) : {};
  const out: Record<string, FloorPlanks> = only.size ? existing : {};
  const report: Result[] = [];
  // ръчният преглед (data/review/visualizer-floors.json): отхвърлени въпреки прага
  const reviewFile = path.join(ROOT, "data/review/visualizer-floors.json");
  const rejected: Record<string, string> = existsSync(reviewFile) ? JSON.parse(readFileSync(reviewFile, "utf8")) : {};
  for (const s of series) {
    if (s.sectionId !== "floors") continue;
    const material = s.characteristics.material?.value;
    if (!material || !MATERIALS.has(material)) continue;
    for (const v of s.variants) {
      if (only.size && !only.has(v.id)) continue;
      if (!only.size && (v.visualizer.layingPattern ?? "straight") !== "straight") continue;
      if (rejected[v.id]) {
        report.push({ id: v.id, name: s.name, ok: false, reason: `ръчен преглед: ${rejected[v.id]}` });
        delete out[v.id];
        continue;
      }
      try {
        const { result, planks } = await build(s, v);
        report.push(result);
        if (planks) out[v.id] = planks;
        else delete out[v.id];
        console.log(result.ok ? "✓" : "✗", v.id, result.name, result.reason ?? "", result.pxPerMm ?? "", result.pieces ?? "", result.deltaE ?? "");
      } catch (e) {
        report.push({ id: v.id, name: s.name, ok: false, reason: `грешка: ${(e as Error).message}` });
      }
    }
  }
  mkdirSync(path.dirname(DATA), { recursive: true });
  writeFileSync(DATA, JSON.stringify(out, null, 1) + "\n");
  writeFileSync(REPORT, JSON.stringify(report, null, 1) + "\n");
  console.log(`влизат ${report.filter((r) => r.ok).length} от ${report.length}`);
}

main();
