/**
 * Цялото разпознаване извън браузъра (Node): същият модел (onnxruntime-web, WASM) и същата обработка от
 * lib/visualizer (detect.ts → refineMasks, wallObjects, линиите под–стена). Служи за бързо сравняване на
 * модели, размери на входа и настройки срещу еталона; крайните числа се мерят в браузъра (eval-detect.mjs).
 * Разликата с браузъра е само в смаляването на снимката (sharp вместо canvas).
 *
 *   npx tsx scripts/visualizer/probe-detect.ts [--model=<onnx>] [--side=640] [--dump=<папка>] [--raw]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import sharp from "sharp";
import * as ort from "onnxruntime-web";
import { roomFromSegmentation, SEG_GROUPS, SEG_GROUP_OF, SEG_SIDE } from "@/lib/visualizer/detect";
import type { RawSegmentation } from "@/lib/visualizer/image-ops";

const flag = (name: string, fallback?: string) => process.argv.find((a) => a.startsWith(`--${name}`))?.split("=")[1] ?? fallback;
const MODEL = flag("model", "public/visualizer/seg/room-seg.onnx")!;
const SIDE = Number(flag("side", String(SEG_SIDE)));
const DUMP = flag("dump");
const SRC = "test-photos/rooms", REF = "test-photos/eval/ref";
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

ort.env.wasm.numThreads = 1;
const session = await ort.InferenceSession.create(readFileSync(MODEL), { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
if (DUMP) mkdirSync(DUMP, { recursive: true });

async function segment(file: string, width: number, height: number): Promise<RawSegmentation & { ms: number }> {
  const k = Math.min(1, SIDE / Math.max(width, height)) || 1;
  const scale = SIDE / Math.max(width, height);
  const round = (v: number) => Math.max(64, Math.round((v * (flag("noup") ? k : scale)) / 32) * 32);
  const w = round(width), h = round(height);
  const px = await sharp(file).removeAlpha().resize(w, h, { fit: "fill", kernel: "cubic" }).raw().toBuffer();
  const area = w * h, input = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) for (let c = 0; c < 3; c++) input[c * area + i] = (px[i * 3 + c] / 255 - MEAN[c]) / STD[c];
  const t0 = performance.now();
  const out = (await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, h, w]) }))[session.outputNames[0]];
  const ms = performance.now() - t0;
  const [, classes, oh, ow] = out.dims as number[];
  const values = out.data as Float32Array, n = ow * oh;
  // същото като в public/visualizer/seg/seg-worker.mjs
  const groups = new Uint8Array(SEG_GROUPS * n), exp = new Float32Array(classes);
  for (let i = 0; i < n; i++) {
    let max = -Infinity;
    for (let c = 0; c < classes; c++) { const v = values[c * n + i]; if (v > max) max = v; }
    let sum = 0;
    for (let c = 0; c < classes; c++) { const e = Math.exp(values[c * n + i] - max); exp[c] = e; sum += e; }
    for (const [c, g] of Object.entries(SEG_GROUP_OF)) {
      const at = g * n + i;
      groups[at] = Math.min(255, groups[at] + Math.round((exp[Number(c)] / sum) * 255));
    }
  }
  return { w: ow, h: oh, groups, ms };
}

async function iou(mask: Uint8ClampedArray, width: number, height: number, ref: string) {
  if (!existsSync(ref)) return NaN;
  const r = await sharp(ref).greyscale().resize(width, height, { fit: "fill" }).raw().toBuffer();
  let inter = 0, union = 0;
  for (let i = 0; i < mask.length; i++) {
    const p = mask[i] >= 128, q = r[i] >= 128;
    if (p && q) inter++;
    if (p || q) union++;
  }
  return union ? inter / union : 1;
}

const photos = readdirSync(SRC).filter((f) => /\.(jfif|jpe?g|png|webp)$/i.test(f)).sort();
const rows: string[] = [];
let sf = 0, sw = 0, sm = 0, sp = 0;
for (let n = 0; n < photos.length; n++) {
  const name = `p${n + 1}`, file = `${SRC}/${photos[n]}`;
  const { data, info } = await sharp(file).removeAlpha().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixels = { width: info.width, height: info.height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), colorSpace: "srgb" } as unknown as ImageData;
  const raw = await segment(file, info.width, info.height);
  if (process.argv.includes("--raw")) {
    // колко съвпада суровата вероятност за под и стена при различни прагове (преди обработката)
    const m = raw.w * raw.h, line: string[] = [];
    for (const [key, g] of [["floor", 0], ["wall", 1]] as const) {
      const ref = await sharp(`${REF}/${name}-${key}.png`).greyscale().resize(raw.w, raw.h, { fit: "fill" }).raw().toBuffer();
      for (const thr of [0.05, 0.1, 0.2, 0.35, 0.5]) {
        let inter = 0, union = 0;
        for (let i = 0; i < m; i++) { const p = raw.groups[g * m + i] >= thr * 255, q = ref[i] >= 128; if (p && q) inter++; if (p || q) union++; }
        line.push(`${key}@${thr} ${(inter / union).toFixed(2)}`);
      }
    }
    console.log(name, line.join("  "));
  }
  const t0 = performance.now();
  const tune = flag("tune") ? (([r, eps, passes, work]) => ({ r, eps, passes, work }))(flag("tune")!.split(",").map(Number)) : undefined;
  const { own, result } = roomFromSegmentation(raw, pixels, tune);
  const post = performance.now() - t0;
  const floor = await iou(own.masks.floor, info.width, info.height, `${REF}/${name}-floor.png`);
  const wall = await iou(own.masks.wall, info.width, info.height, `${REF}/${name}-wall.png`);
  sf += floor; sw += wall; sm += raw.ms; sp += post;
  rows.push(`${name} ${result.padEnd(11)} seg ${raw.ms.toFixed(0).padStart(5)} ms  post ${post.toFixed(0).padStart(4)} ms  floor ${floor.toFixed(3)}  wall ${wall.toFixed(3)}`);
  if (DUMP) {
    const rgb = Buffer.alloc(info.width * info.height * 3);
    for (let i = 0; i < info.width * info.height; i++) {
      const f = own.masks.floor[i] / 255, w = own.masks.wall[i] / 255, fr = own.masks.front[i] / 255;
      for (let k = 0; k < 3; k++) {
        let v = data[i * 4 + k] * 0.45;
        v += 0.55 * (f * [40, 200, 80][k] + w * [60, 110, 240][k] + Math.max(0, 1 - f - w) * (fr > 0.5 ? [200, 60, 60][k] : data[i * 4 + k]));
        rgb[i * 3 + k] = Math.min(255, v);
      }
    }
    await sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } }).jpeg({ quality: 85 }).toFile(`${DUMP}/${name}.jpg`);
  }
}
console.log(rows.join("\n"));
console.log(`mean: floor ${(sf / photos.length).toFixed(3)} wall ${(sw / photos.length).toFixed(3)}  seg ${(sm / photos.length).toFixed(0)} ms  post ${(sp / photos.length).toFixed(0)} ms`);
