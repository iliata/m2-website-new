/**
 * Проверка на разпознаването извън браузъра: същият модел и същите сметки (маски, камера, стени) върху тестова снимка.
 * Пише картинка с очертанията в D:/dev-cache/viz-tests/probe-<име>.jpg и числата на конзолата.
 *
 *   npx tsx scripts/visualizer/probe-photo.ts lounge empty door
 */
import "../env-d";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import * as ort from "onnxruntime-web";
import { baseLines, coverage, floorWallBoundary, fit, grayscale, maskTop, refineMasks, straighten, wallColumns } from "@/lib/visualizer/image-ops";
import { estimateCamera, estimatePitch, faceIndex, facesFromLines, horizonY, quadFromMask } from "@/lib/visualizer/room-geometry";

const DIR = "D:/dev-cache/viz-tests";
const GROUP_OF: Record<number, number> = { 3: 0, 0: 1, 14: 2, 8: 3, 5: 4, 28: 5 };
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

async function main() {
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(readFileSync("public/visualizer/seg/room-seg.onnx"), { executionProviders: ["wasm"] });
  for (const name of process.argv.slice(2)) {
    const file = `${DIR}/${name}.jpg`;
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const photo = { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
    const [mw0, mh0] = fit(info.width, info.height, Number(process.env.SIDE ?? 512));
    const mw = Math.round(mw0 / 32) * 32, mh = Math.round(mh0 / 32) * 32;
    const small = await sharp(file).resize(mw, mh, { fit: "fill" }).removeAlpha().raw().toBuffer();
    const input = new Float32Array(3 * mw * mh);
    for (let i = 0; i < mw * mh; i++) for (let c = 0; c < 3; c++) input[c * mw * mh + i] = (small[i * 3 + c] / 255 - MEAN[c]) / STD[c];
    const t0 = performance.now();
    const out = (await session.run({ image: new ort.Tensor("float32", input, [1, 3, mh, mw]) })).logits;
    const ms = Math.round(performance.now() - t0);
    const [, classes, h, w] = out.dims as number[];
    const values = out.data as Float32Array;
    const n = w * h;
    const groups = new Uint8Array(6 * n);
    for (let i = 0; i < n; i++) {
      let max = -Infinity, sum = 0;
      for (let c = 0; c < classes; c++) max = Math.max(max, values[c * n + i]);
      for (let c = 0; c < classes; c++) sum += Math.exp(values[c * n + i] - max);
      for (const c in GROUP_OF) groups[GROUP_OF[c] * n + i] = Math.round((Math.exp(values[Number(c) * n + i] - max) / sum) * 255);
    }
    const tune = process.env.TUNE ? JSON.parse(process.env.TUNE) : undefined;
    const masks = refineMasks({ w, h, groups }, photo, tune);
    const [gw, gh] = fit(photo.width, photo.height, 420);
    const gray = grayscale(photo, gw, gh).map((v) => v * 255);
    const pitch = estimatePitch(gray, gw, gh);
    const camera = estimateCamera(gray, gw, gh, photo.width, photo.height, maskTop(masks.floor, photo.width, photo.height));
    const boundary = floorWallBoundary(masks.floor, masks.wall, photo.width, photo.height);
    const lines = baseLines(boundary, grayscale(photo, gw, gh), gw, gh, photo.width, photo.height);
    straighten(masks, lines);
    const faces = facesFromLines(camera, lines).filter((f) => !!f);
    const index = faceIndex(camera, wallColumns(lines, photo.width), photo.width, photo.height);
    const door = quadFromMask(masks.door, photo.width, photo.height);
    console.log(name, `${ms} ms`, "floor", coverage(masks.floor).toFixed(2), "wall", coverage(masks.wall).toFixed(2), "front", coverage(masks.front).toFixed(2),
      "pitch°", pitch ? ((pitch.pitch * 180) / Math.PI).toFixed(1) : "-", "roll°", pitch ? ((pitch.roll * 180) / Math.PI).toFixed(1) : "-", "n", pitch?.support,
      "horizon", (horizonY(camera) / photo.height).toFixed(2), "boundary", boundary.length, "faces", faces.map((f) => `[${f.origin.map(Math.round)}|${f.direction.map((v) => v.toFixed(2))}]`).join(" "), "door", door ? door.map((p) => p.map(Math.round).join(",")).join(" ") : "-");
    // картинка: под = червено, стените по номер = синьо/зелено/жълто, мебели = без цвят
    const tintOf = [[60, 110, 255], [40, 200, 120], [240, 200, 40]];
    const rgb = Buffer.alloc(photo.width * photo.height * 3);
    for (let i = 0; i < photo.width * photo.height; i++) {
      let r = photo.data[i * 4], g = photo.data[i * 4 + 1], b = photo.data[i * 4 + 2];
      const f = masks.floor[i] / 255, wl = masks.wall[i] / 255, d = masks.door[i] / 255;
      const mixTo = (c: number[], a: number) => { r += (c[0] - r) * a; g += (c[1] - g) * a; b += (c[2] - b) * a; };
      mixTo([255, 60, 60], f * 0.5);
      if (index[i] !== 255) mixTo(tintOf[index[i] % 3], wl * 0.5);
      mixTo([255, 0, 255], d * 0.5);
      rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b;
    }
    const hy = Math.round(horizonY(camera));
    if (hy >= 0 && hy < photo.height) for (let x = 0; x < photo.width; x++) for (let k = -1; k <= 1; k++) rgb.set([255, 255, 0], (Math.min(photo.height - 1, Math.max(0, hy + k)) * photo.width + x) * 3);
    const linePts: [number, number][] = [];
    for (const l of lines) for (let x = l.x0; x <= l.x1; x += 6) linePts.push([x, l.a + l.b * x]);
    for (const [x, y] of linePts) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const xx = Math.round(x) + dx, yy = Math.round(y) + dy;
      if (xx >= 0 && yy >= 0 && xx < photo.width && yy < photo.height) rgb.set([255, 255, 255], (yy * photo.width + xx) * 3);
    }
    await sharp(rgb, { raw: { width: photo.width, height: photo.height, channels: 3 } }).resize(800).jpeg({ quality: 74 }).toFile(`${DIR}/probe-${name}${process.env.TAG ?? ""}.jpg`);
  }
}
void main();
