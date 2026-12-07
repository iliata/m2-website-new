/**
 * Проба на модел за разпознаване извън браузъра (Node + onnxruntime-web, WASM): какво вижда моделът във всяка
 * пробна снимка и колко съвпада с еталона, преди всякаква обработка на маските. Служи за сравняване на модели,
 * размери на входа и съответствия на класовете; крайните числа се мерят в браузъра (eval-detect.mjs).
 *
 *   node scripts/visualizer/probe-seg.mjs [--model=public/visualizer/seg/room-seg.onnx] [--side=512] [--tta] [--dump=<папка>]
 *
 * --side  дългата страна на входа (кратна на 32); --tta  усреднява с огледалния образ;
 * --dump  пази картата на класовете (оцветена) за преглед.
 */
import { readFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import sharp from "sharp";
import * as ort from "onnxruntime-web";

const flag = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}`))?.split("=")[1] ?? fallback;
const MODEL = flag("model", "public/visualizer/seg/room-seg.onnx");
const SIDE = Number(flag("side", 512));
const TTA = process.argv.includes("--tta");
const DUMP = flag("dump");
const SRC = "test-photos/rooms", REF = "test-photos/eval/ref";
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
export const ADE = ["wall", "building", "sky", "floor", "tree", "ceiling", "road", "bed", "windowpane", "grass", "cabinet", "sidewalk", "person", "earth", "door", "table", "mountain", "plant", "curtain", "chair", "car", "water", "painting", "sofa", "shelf", "house", "sea", "mirror", "rug", "field", "armchair", "seat", "fence", "desk", "rock", "wardrobe", "lamp", "bathtub", "railing", "cushion", "base", "box", "column", "signboard", "chest", "counter", "sand", "sink", "skyscraper", "fireplace", "refrigerator", "grandstand", "path", "stairs", "runway", "case", "pool table", "pillow", "screen door", "stairway", "river", "bridge", "bookcase", "blind", "coffee table", "toilet", "flower", "book", "hill", "bench", "countertop", "stove", "palm", "kitchen island", "computer", "swivel chair", "boat", "bar", "arcade", "hovel", "bus", "towel", "light", "truck", "tower", "chandelier", "awning", "streetlight", "booth", "television", "airplane", "dirt track", "apparel", "pole", "land", "bannister", "escalator", "ottoman", "bottle", "buffet", "poster", "stage", "van", "ship", "fountain", "conveyer", "canopy", "washer", "plaything", "pool", "stool", "barrel", "basket", "waterfall", "tent", "bag", "minibike", "cradle", "oven", "ball", "food", "step", "tank", "trade name", "microwave", "pot", "animal", "bicycle", "lake", "dishwasher", "screen", "blanket", "sculpture", "hood", "sconce", "vase", "traffic light", "tray", "ashcan", "fan", "pier", "crt screen", "plate", "monitor", "bulletin board", "shower", "radiator", "glass", "clock", "flag"];

ort.env.wasm.numThreads = 1;
const session = await ort.InferenceSession.create(readFileSync(MODEL), { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
const inputName = session.inputNames[0], outputName = session.outputNames[0];
if (DUMP) mkdirSync(DUMP, { recursive: true });

async function logits(file, w, h, flip) {
  let img = sharp(file).removeAlpha().resize(w, h, { fit: "fill", kernel: "cubic" });
  if (flip) img = img.flop();
  const px = await img.raw().toBuffer();
  const area = w * h, input = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) for (let c = 0; c < 3; c++) input[c * area + i] = (px[i * 3 + c] / 255 - MEAN[c]) / STD[c];
  const t0 = performance.now();
  const out = (await session.run({ [inputName]: new ort.Tensor("float32", input, [1, 3, h, w]) }))[outputName];
  const ms = performance.now() - t0;
  const [, classes, oh, ow] = out.dims;
  let data = out.data;
  if (flip) {
    const f = new Float32Array(data.length);
    for (let c = 0; c < classes; c++) for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) f[c * oh * ow + y * ow + x] = data[c * oh * ow + y * ow + (ow - 1 - x)];
    data = f;
  }
  return { data, classes, oh, ow, ms };
}

const photos = readdirSync(SRC).filter((f) => /\.(jfif|jpe?g|png|webp)$/i.test(f)).sort();
const sums = { floor: 0, wall: 0, ms: 0 };
for (let n = 0; n < photos.length; n++) {
  const name = `p${n + 1}`, file = `${SRC}/${photos[n]}`;
  const meta = await sharp(file).metadata();
  const k = SIDE / Math.max(meta.width, meta.height);
  const round = (v) => Math.max(64, Math.round((v * k) / 32) * 32);
  const w = round(meta.width), h = round(meta.height);
  const a = await logits(file, w, h, false);
  let { data } = a;
  if (TTA) {
    const b = await logits(file, w, h, true);
    data = data.map((v, i) => v + b.data[i]);
  }
  const { classes, oh, ow } = a, m = oh * ow;
  const arg = new Uint8Array(m), count = new Array(classes).fill(0);
  for (let i = 0; i < m; i++) {
    let best = 0, bv = -Infinity;
    for (let c = 0; c < classes; c++) if (data[c * m + i] > bv) { bv = data[c * m + i]; best = c; }
    arg[i] = best;
    count[best]++;
  }
  const top = count.map((c, i) => [i, c / m]).filter((x) => x[1] > 0.004).sort((x, y) => y[1] - x[1]).map(([i, p]) => `${ADE[i] ?? i} ${(p * 100).toFixed(1)}`).join(", ");
  const score = async (key, ids) => {
    const ref = `${REF}/${name}-${key}.png`;
    if (!existsSync(ref)) return null;
    const r = await sharp(ref).greyscale().resize(ow, oh, { fit: "fill" }).raw().toBuffer();
    let inter = 0, union = 0;
    for (let i = 0; i < m; i++) {
      const p = ids.includes(arg[i]), q = r[i] >= 128;
      if (p && q) inter++;
      if (p || q) union++;
    }
    return union ? inter / union : 1;
  };
  const floor = await score("floor", [3]), wall = await score("wall", [0]);
  sums.floor += floor; sums.wall += wall; sums.ms += a.ms;
  console.log(`${name} ${w}x${h}→${ow}x${oh} ${a.ms.toFixed(0)} ms  floor ${floor?.toFixed(3)} wall ${wall?.toFixed(3)}\n   ${top}`);
  if (DUMP) {
    const rgb = Buffer.alloc(m * 3);
    for (let i = 0; i < m; i++) {
      const c = arg[i];
      const col = c === 3 ? [40, 200, 80] : c === 0 ? [60, 110, 240] : c === 5 ? [200, 200, 200] : c === 28 ? [230, 120, 200] : c === 14 ? [240, 200, 40] : c === 8 ? [80, 220, 230] : [(c * 67) % 200 + 30, (c * 131) % 160 + 20, (c * 29) % 120 + 20];
      rgb.set(col, i * 3);
    }
    await sharp(rgb, { raw: { width: ow, height: oh, channels: 3 } }).resize(meta.width, meta.height, { kernel: "nearest" }).png().toFile(`${DUMP}/${name}-classes.png`);
  }
}
console.log(`mean raw IoU: floor ${(sums.floor / photos.length).toFixed(3)} wall ${(sums.wall / photos.length).toFixed(3)}  ${(sums.ms / photos.length).toFixed(0)} ms/photo (Node WASM, 1 нишка)`);
