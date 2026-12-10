/**
 * Оценка „докосни пода“ (О10, docs/plans/visualizer-eval.md): SAM 2.1 с точки срещу сегашния модел с четката.
 * Само за измерване, сайтът не го ползва. Пуска се от scripts/visualizer/eval-taps.mjs.
 *
 * Симулация на докосванията (обичайният протокол за интерактивна сегментация): първото докосване е в най-вътрешната
 * точка на истинската повърхност; всяко следващо е в най-вътрешната точка на по-голямата грешка — положително, ако
 * маската пропуска, отрицателно, ако прелива. Четката на сегашния модел се симулира по същия начин с петна с
 * размера по подразбиране (4 % от дългата страна); ако петно не подобрява, размерът се намалява наполовина (до 1 %),
 * както би направил човек.
 */
import { SEG_GROUP_OF, SEG_GROUPS, roomFromSegmentation } from "../../lib/visualizer/detect";
import { modelSize } from "../../lib/visualizer/segment";
import { decodePhoto } from "../../lib/visualizer/studio-scene";
import { applyStroke, strokeMask } from "../../lib/visualizer/studio-own";
import type { RawSegmentation, RoomMasks } from "../../lib/visualizer/image-ops";

type Surface = "floor" | "wall";
type Mask = Uint8ClampedArray;
const surfaces = ["floor", "wall"] as const;
type Reference = Partial<Record<Surface | `${Surface}Holes`, string[]>> & { png?: [string, string] };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ort = any;

/* ───────── еталоните (същото като eval-surfaces-browser.ts) ───────── */

async function referenceMasks(ref: Reference, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const result = {} as Record<Surface, Mask>;
  for (const [index, surface] of surfaces.entries()) {
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, width, height);
    if (ref.png) {
      const img = new Image();
      img.src = ref.png[index];
      await img.decode();
      if (img.naturalWidth !== width || img.naturalHeight !== height) throw new Error("Historical mask/photo dimensions differ");
      ctx.drawImage(img, 0, 0);
    } else {
      for (const [colour, polygons] of [["white", ref[surface]], ["black", ref[`${surface}Holes`]]] as const) {
        ctx.fillStyle = colour;
        for (const polygon of polygons ?? []) {
          ctx.beginPath();
          for (const point of polygon.split(" ")) {
            const [x, y] = point.split(",").map(Number);
            ctx.lineTo(x * width / 395, y * height / 247);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    result[surface] = ctx.getImageData(0, 0, width, height).data.filter((_, n) => n % 4 === 0);
  }
  return result;
}

/** IoU при алфа ≥128; пикселите, означени и като под, и като стена в еталона, не се броят */
function iou(pred: Mask, truth: Mask, other: Mask) {
  let inter = 0, union = 0;
  for (let i = 0; i < truth.length; i++) {
    if (truth[i] >= 128 && other[i] >= 128) continue;
    const p = pred[i] >= 128, t = truth[i] >= 128;
    inter += Number(p && t);
    union += Number(p || t);
  }
  return union ? inter / union : 1;
}

/** Разстояние до края на областта (chamfer 3-4); връща най-вътрешната точка и разстоянието ѝ */
function innermost(region: Uint8Array, width: number, height: number): { x: number; y: number; d: number } | null {
  const d = new Float32Array(width * height);
  const big = 1e9;
  for (let i = 0; i < d.length; i++) d[i] = region[i] ? big : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : d[y * width + x]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    if (!d[i]) continue;
    d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
  }
  let best = null as { x: number; y: number; d: number } | null;
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) {
    const i = y * width + x;
    if (!d[i]) continue;
    d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
    if (!best || d[i] > best.d) best = { x, y, d: d[i] };
  }
  return best;
}

/** Следващото докосване: в по-голямата от двете грешки (пропуск или преливане) */
function nextClick(pred: Mask, truth: Mask, other: Mask, width: number, height: number) {
  const miss = new Uint8Array(truth.length), extra = new Uint8Array(truth.length);
  for (let i = 0; i < truth.length; i++) {
    if (truth[i] >= 128 && other[i] >= 128) continue;
    const p = pred[i] >= 128, t = truth[i] >= 128;
    miss[i] = Number(t && !p);
    extra[i] = Number(p && !t);
  }
  const a = innermost(miss, width, height), b = innermost(extra, width, height);
  if (!a && !b) return null;
  return !b || (a && a.d >= b.d) ? { x: a!.x, y: a!.y, positive: true, depth: a!.d / 3 } : { x: b.x, y: b.y, positive: false, depth: b.d / 3 };
}

/* ───────── SAM 2.1 ───────── */

let ort: Ort = null;
const sessions: { encoder?: Ort; decoder?: Ort; bytes?: number; names?: unknown } = {};

async function fetchBytes(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

async function loadSam(encoder: string, decoder: string) {
  const started = performance.now();
  ort = await import(/* webpackIgnore: true */ "/visualizer/seg/ort.wasm.min.mjs" as string);
  ort.env.wasm.wasmPaths = "/visualizer/seg/";
  ort.env.wasm.proxy = false;
  ort.env.wasm.numThreads = 1;
  let bytes = 0;
  const create = async (name: string) => {
    const [model, data] = await Promise.all([fetchBytes(`/models/${name}.onnx`), fetchBytes(`/models/${name}.onnx_data`)]);
    bytes += model.byteLength + data.byteLength;
    return ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all",
      externalData: [{ path: `${name}.onnx_data`, data }] });
  };
  sessions.encoder = await create(encoder);
  sessions.decoder = await create(decoder);
  sessions.bytes = bytes;
  sessions.names = {
    encoder: { in: sessions.encoder.inputNames, out: sessions.encoder.outputNames },
    decoder: { in: sessions.decoder.inputNames, out: sessions.decoder.outputNames },
  };
  return { loadMs: performance.now() - started, bytes, names: sessions.names };
}

let PICK: "sam" | "best" = "sam";
const SIDE = 1024, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

async function encode(canvas: HTMLCanvasElement) {
  const small = document.createElement("canvas");
  small.width = small.height = SIDE;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, SIDE, SIDE);
  const rgba = ctx.getImageData(0, 0, SIDE, SIDE).data;
  const n = SIDE * SIDE, input = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) input[c * n + i] = (rgba[i * 4 + c] / 255 - MEAN[c]) / STD[c];
  const started = performance.now();
  const out = await sessions.encoder.run({ [sessions.encoder.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]) });
  return { embeddings: out as Record<string, unknown>, ms: performance.now() - started };
}

async function decode(embeddings: Record<string, unknown>, clicks: { x: number; y: number; positive: boolean }[], width: number, height: number) {
  const points = new Float32Array(clicks.flatMap(({ x, y }) => [(x + 0.5) * SIDE / width, (y + 0.5) * SIDE / height]));
  const labels = BigInt64Array.from(clicks.map(({ positive }) => (positive ? 1n : 0n)));
  const feeds: Record<string, unknown> = {};
  for (const name of sessions.decoder.inputNames as string[]) {
    if (name in embeddings) feeds[name] = embeddings[name];
    else if (name === "input_points") feeds[name] = new ort.Tensor("float32", points, [1, 1, clicks.length, 2]);
    else if (name === "input_labels") feeds[name] = new ort.Tensor("int64", labels, [1, 1, clicks.length]);
    // без правоъгълник: празен тензор (както в transformers.js)
    else if (name === "input_boxes") feeds[name] = new ort.Tensor("float32", new Float32Array(0), [1, 0, 4]);
    else throw new Error("Unknown decoder input " + name);
  }
  const started = performance.now();
  const out = await sessions.decoder.run(feeds);
  const ms = performance.now() - started;
  const scores = out.iou_scores.data as Float32Array;
  const masks = out.pred_masks;
  const [mh, mw] = masks.dims.slice(-2) as number[];
  const count = scores.length;
  // както в SAM: едно докосване → най-добрата от трите маски по оценката на модела; повече докосвания → маска 0
  // (изходът за една маска). При „best“ се взима най-високата оценка и при повече докосвания (за сравнение).
  let pick = 0;
  if (clicks.length === 1 || PICK === "best") for (let k = 1; k < count; k++) if (scores[k] > scores[pick]) pick = k;
  const logits = (masks.data as Float32Array).subarray(pick * mh * mw, (pick + 1) * mh * mw);
  const mask = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const fy = Math.min(mh - 1, Math.max(0, (y + 0.5) * mh / height - 0.5)), y0 = Math.floor(fy), y1 = Math.min(mh - 1, y0 + 1), wy = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(mw - 1, Math.max(0, (x + 0.5) * mw / width - 0.5)), x0 = Math.floor(fx), x1 = Math.min(mw - 1, x0 + 1), wx = fx - x0;
      const v = (logits[y0 * mw + x0] * (1 - wx) + logits[y0 * mw + x1] * wx) * (1 - wy) + (logits[y1 * mw + x0] * (1 - wx) + logits[y1 * mw + x1] * wx) * wy;
      mask[y * width + x] = v > 0 ? 255 : 0;
    }
  }
  return { mask, ms, score: scores[pick] };
}

/* ───────── сегашният модел (непроменен worker на сайта) ───────── */

const worker = new Worker("/visualizer/seg/seg-worker.mjs", { type: "module" });
let requestId = 0;
async function currentModel(canvas: HTMLCanvasElement): Promise<RawSegmentation & { ms: number }> {
  const [width, height] = modelSize(canvas.width, canvas.height);
  const small = document.createElement("canvas");
  small.width = width;
  small.height = height;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    const receive = ({ data }: MessageEvent) => {
      if (data.id !== id || data.type === "progress") return;
      worker.removeEventListener("message", receive);
      if (data.type === "result") resolve(data);
      else reject(new Error(data.message));
    };
    worker.addEventListener("message", receive);
    worker.postMessage({ type: "run", id, width, height, pixels, base: new URL("/visualizer/seg/", location.href).href,
      total: 24_618_517, groupOf: SEG_GROUP_OF, groups: SEG_GROUPS }, [pixels.buffer]);
  });
}

function brushToTarget(masks: RoomMasks, surface: Surface, truth: Record<Surface, Mask>, width: number, height: number, limit: number) {
  const other = surface === "floor" ? "wall" : "floor";
  const copy = { ...masks, floor: masks.floor.slice(), wall: masks.wall.slice(), front: masks.front.slice() } as RoomMasks;
  let score = iou(copy[surface], truth[surface], truth[other]);
  const start = score;
  let dabs = 0, size = 4;
  while (score < 0.9 && dabs < limit) {
    const click = nextClick(copy[surface], truth[surface], truth[other], width, height);
    if (!click) break;
    const radius = (size / 100) * Math.max(width, height);
    const before = { floor: copy.floor.slice(), wall: copy.wall.slice(), front: copy.front.slice() };
    applyStroke(copy, surface, strokeMask([[click.x, click.y]], radius, width, height), !click.positive);
    dabs++;
    const next = iou(copy[surface], truth[surface], truth[other]);
    if (next <= score && size > 1) {
      Object.assign(copy, before);
      size = Math.max(1, size / 2);
      continue;
    }
    score = next;
  }
  return { start, final: score, dabs, reached: score >= 0.9 };
}

/* ───────── измерването на една снимка ───────── */

async function measure(ref: Reference, options: { maxClicks: number; brushLimit: number; current: boolean; pick?: "sam" | "best" }) {
  PICK = options.pick ?? "sam";
  const file = document.querySelector<HTMLInputElement>("input")!.files![0];
  const { pixels, canvas } = await decodePhoto(file);
  const { width, height } = pixels;
  const truth = await referenceMasks(ref, width, height);
  const result: Record<string, unknown> = { size: [width, height] };

  if (sessions.encoder) {
    const { embeddings, ms: encoderMs } = await encode(canvas);
    const taps: Record<string, unknown> = {};
    for (const surface of surfaces) {
      const other = surface === "floor" ? "wall" : "floor";
      const first = innermost(Uint8Array.from(truth[surface], (v, i) => Number(v >= 128 && truth[other][i] < 128)), width, height);
      if (!first) continue;
      const clicks = [{ x: first.x, y: first.y, positive: true }];
      const curve: number[] = [], decoderMs: number[] = [];
      let reachedAt: number | null = null;
      for (let k = 1; k <= options.maxClicks; k++) {
        const { mask, ms } = await decode(embeddings, clicks, width, height);
        decoderMs.push(ms);
        const score = iou(mask, truth[surface], truth[other]);
        curve.push(score);
        if (score >= 0.9 && reachedAt === null) reachedAt = k;
        if (k >= 3 && reachedAt !== null) break;
        const next = nextClick(mask, truth[surface], truth[other], width, height);
        if (!next) break;
        clicks.push(next);
      }
      taps[surface] = { curve, reachedAt, decoderMs };
    }
    result.sam = { encoderMs, taps };
  }

  if (options.current) {
    const raw = await currentModel(canvas);
    const detected = roomFromSegmentation(raw, pixels);
    const masks = detected.own.masks;
    result.current = {
      workerMs: raw.ms, result: detected.result,
      floor: brushToTarget(masks, "floor", truth, width, height, options.brushLimit),
      wall: brushToTarget(masks, "wall", truth, width, height, options.brushLimit),
    };
  }
  return result;
}

Object.assign(window, { evalTaps: { loadSam, measure } });
