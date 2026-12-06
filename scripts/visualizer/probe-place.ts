/**
 * Проверка извън браузъра на двете неща, които се виждат най-много върху своя снимка: предметите по стената
 * (да няма петна) и мястото на вратата и санитарията (само върху свободна стена, със своята перспектива).
 * Същият модел и същите сметки като в браузъра; рисува груба картинка в D:/dev-cache/viz-tests/work/.
 *
 *   npx tsx scripts/visualizer/probe-place.ts lounge empty door kitchen phone parquet
 *
 * Суровият изход на модела се пази в D:/dev-cache/viz-tests/work/raw-<име>.bin, за да не се смята всеки път.
 */
import "../env-d";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { coverage, fit, lightMap, refineMasks, wallObjects, type RawSegmentation } from "@/lib/visualizer/image-ops";
import { cover, itemShape, placeScene, spots, type PlaceKind } from "@/lib/visualizer/placement";
import { cameraFor, ownState } from "@/lib/visualizer/studio-scene";

const DIR = "D:/dev-cache/viz-tests";
const WORK = `${DIR}/work`;
const GROUP_OF: Record<number, number> = { 3: 0, 0: 1, 14: 2, 8: 3, 5: 4, 28: 5, 18: 6, 63: 6, 58: 6 };
const GROUPS = 7;
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
mkdirSync(WORK, { recursive: true });

async function raw(name: string, file: string, width: number, height: number): Promise<RawSegmentation> {
  const cache = `${WORK}/raw-${name}.bin`;
  const [mw0, mh0] = fit(width, height, 512);
  const mw = Math.max(64, Math.round(mw0 / 32) * 32), mh = Math.max(64, Math.round(mh0 / 32) * 32);
  if (existsSync(cache)) {
    const buffer = readFileSync(cache);
    const w = buffer.readUInt16LE(0), h = buffer.readUInt16LE(2);
    return { w, h, groups: new Uint8Array(buffer.subarray(4)) };
  }
  const ort = await import("onnxruntime-web");
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(readFileSync("public/visualizer/seg/room-seg.onnx"), { executionProviders: ["wasm"] });
  const small = await sharp(file).resize(mw, mh, { fit: "fill" }).removeAlpha().raw().toBuffer();
  const input = new Float32Array(3 * mw * mh);
  for (let i = 0; i < mw * mh; i++) for (let c = 0; c < 3; c++) input[c * mw * mh + i] = (small[i * 3 + c] / 255 - MEAN[c]) / STD[c];
  const out = (await session.run({ image: new ort.Tensor("float32", input, [1, 3, mh, mw]) })).logits;
  const [, classes, h, w] = out.dims as number[];
  const values = out.data as Float32Array;
  const n = w * h;
  const groups = new Uint8Array(GROUPS * n);
  for (let i = 0; i < n; i++) {
    let max = -Infinity, sum = 0;
    for (let c = 0; c < classes; c++) max = Math.max(max, values[c * n + i]);
    for (let c = 0; c < classes; c++) sum += Math.exp(values[c * n + i] - max);
    for (const c in GROUP_OF) {
      const at = GROUP_OF[c] * n + i;
      groups[at] = Math.min(255, groups[at] + Math.round((Math.exp(values[Number(c) * n + i] - max) / sum) * 255));
    }
  }
  const head = Buffer.alloc(4);
  head.writeUInt16LE(w, 0);
  head.writeUInt16LE(h, 2);
  writeFileSync(cache, Buffer.concat([head, Buffer.from(groups)]));
  return { w, h, groups };
}

const toLin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);

async function main() {
  const names = process.argv.slice(2).filter((a) => !a.startsWith("-"));
  const plain = process.argv.includes("--plain");
  for (const name of names) {
    const file = `${DIR}/${name}.jpg`;
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height;
    const pixels = { width: W, height: H, data: new Uint8ClampedArray(data), colorSpace: "srgb" } as unknown as ImageData;
    const masks = refineMasks(await raw(name, file, W, H), pixels);
    const t0 = performance.now();
    const objects = plain ? [] : wallObjects(masks, pixels);
    const t1 = performance.now();
    const own = ownState(pixels, masks, "model", cameraFor(pixels, masks.floor));
    const light = lightMap(pixels, masks.wall, own.tint, masks.smooth);
    // стените в един равен цвят × светлината: така петната се виждат най-ясно
    const paint = [0.2, 0.33, 0.42];
    const rgb = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) {
      const ly = Math.min(light.height - 1, Math.floor((y * light.height) / H));
      for (let x = 0; x < W; x++) {
        const i = y * W + x, l = (ly * light.width + Math.min(light.width - 1, Math.floor((x * light.width) / W))) * 4;
        const a = masks.wall[i] / 255;
        for (let c = 0; c < 3; c++) {
          const lit = toSrgb((paint[c] * toLin(light.data[l + c])) / light.albedo);
          rgb[i * 3 + c] = Math.round(pixels.data[i * 4 + c] * (1 - a) + lit * a);
        }
      }
    }
    const scene = placeScene(own);
    const report: string[] = [];
    const draw: { quad: number[][]; colour: number[] }[] = [];
    const kinds: [PlaceKind, number, number[]][] = [["door", 0.46, [255, 60, 200]], ["basin", 1.6, [60, 255, 120]], ["toilet", 1.25, [255, 220, 40]]];
    for (const [kind, ratio, colour] of kinds) {
      const shape = itemShape(kind, ratio, undefined, 1);
      const list = spots(scene, shape);
      const best = [...list].sort((p, q) => q.score - p.score)[0];
      report.push(`${kind} ${list.length}${best ? ` best wall ${best.wall}${best.replace ? " (replace)" : ""} cover ${cover(scene.masks.wall, W, H, best.quad).on.toFixed(2)} block ${cover(scene.masks.block, W, H, best.quad).on.toFixed(2)}` : ""}`);
      for (const s of list) draw.push({ quad: [s.quad[3], s.quad[2]], colour: colour.map((v) => v * 0.6) });
      if (best) draw.push({ quad: best.quad, colour });
    }
    const dot = (x: number, y: number, colour: number[], r = 2) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = Math.round(x) + dx, yy = Math.round(y) + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H) rgb.set(colour, (yy * W + xx) * 3);
      }
    };
    for (const { quad, colour } of draw)
      for (let k = 0; k < quad.length; k++) {
        const p = quad[k], q = quad[(k + 1) % quad.length];
        const steps = Math.max(2, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2));
        for (let s = 0; s <= steps; s++) dot(p[0] + ((q[0] - p[0]) * s) / steps, p[1] + ((q[1] - p[1]) * s) / steps, colour, quad.length === 2 ? 1 : 2);
      }
    for (const line of own.lines ?? []) for (let x = line.x0; x <= line.x1; x += 8) dot(x, line.a + line.b * x, [255, 255, 255], 1);
    await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88 }).toFile(`${WORK}/place-${name}${plain ? "-plain" : ""}.jpg`);
    let k = 0;
    for (const o of objects.slice(0, 8)) {
      const pad = 30;
      const left = Math.max(0, o.x0 - pad), top = Math.max(0, o.y0 - pad);
      const width = Math.min(W, o.x1 + pad) - left, height = Math.min(H, o.y1 + pad) - top;
      await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).extract({ left, top, width, height }).resize({ width: Math.min(900, width * 3), kernel: "nearest" }).png().toFile(`${WORK}/object-${name}-${k++}.png`);
    }
    console.log(name, `objects ${objects.length} (${Math.round(t1 - t0)} ms)`, objects.map((o) => `[${o.x0},${o.y0} ${o.x1 - o.x0}x${o.y1 - o.y0}${o.erased ? " erased" : ""}]`).join(" "),
      "| wall", coverage(masks.wall).toFixed(3), "block", coverage(masks.block).toFixed(3), "door", coverage(masks.door).toFixed(3), "| walls", scene.walls.length, "|", report.join("; "));
  }
}
void main();
