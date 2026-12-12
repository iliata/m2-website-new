import { SEG_GROUP_OF, SEG_GROUPS, roomFromSegmentation } from "../../lib/visualizer/detect";
import { refineMasks } from "../../lib/visualizer/image-ops";
import { modelSize } from "../../lib/visualizer/segment";
import { cameraFor, decodePhoto, ownScene, ownState } from "../../lib/visualizer/studio-scene";
import { buildItems } from "../../lib/visualizer/studio-items";
import type { RawSegmentation, RoomMasks } from "../../lib/visualizer/image-ops";
import type { StudioLayer } from "../../lib/visualizer/studio-types";

type Surface = "floor" | "wall";
type Mask = RoomMasks[Surface];
const surfaces = ["floor", "wall"] as const;
type Reference = Partial<Record<Surface | `${Surface}Holes`, string[]>> & { png?: [string, string] };
type Result = RawSegmentation & { classIds: Uint8Array; runMs: number; ms: number };
const worker = new Worker("/eval-worker.mjs", { type: "module" });
let requestId = 0;

async function infer(canvas: HTMLCanvasElement, side: number): Promise<Result & { input: [number, number]; roundTripMs: number }> {
  const [width, height] = side === 640 ? modelSize(canvas.width, canvas.height) : [canvas.width, canvas.height]
    .map((size) => Math.max(64, Math.round(size * side / Math.max(canvas.width, canvas.height) / 32) * 32));
  const small = document.createElement("canvas");
  small.width = width;
  small.height = height;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const id = ++requestId;
  const started = performance.now();
  const result = await new Promise<Result>((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error("worker timed out")), 90_000);
    function finish(error?: Error, data?: Result) {
      clearTimeout(timer);
      worker.removeEventListener("message", receive);
      worker.removeEventListener("error", failure);
      if (error) reject(error);
      else resolve(data!);
    }
    const failure = () => finish(new Error("worker error"));
    function receive({ data }: MessageEvent) {
      if (data.id !== id) return;
      if (data.type === "result") finish(undefined, data);
      if (data.type === "error") finish(new Error(data.message));
    }
    worker.addEventListener("message", receive);
    worker.addEventListener("error", failure);
    worker.postMessage({ type: "run", id, width, height, pixels, base: new URL("/visualizer/seg/", location.href).href,
      total: 24_618_517, groupOf: SEG_GROUP_OF, groups: SEG_GROUPS }, [pixels.buffer]);
  });
  return { ...result, input: [width, height], roundTripMs: performance.now() - started };
}

function readMask(ctx: CanvasRenderingContext2D, width: number, height: number): Mask {
  return ctx.getImageData(0, 0, width, height).data.filter((_, n) => n % 4 === 0);
}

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
    result[surface] = readMask(ctx, width, height);
  }
  return result;
}

function compare(pred: Record<Surface, Mask>, truth: Record<Surface, Mask>) {
  let floor = 0, wall = 0, floorAsWall = 0, wallAsFloor = 0, floorMiss = 0, wallMiss = 0, overlap = 0;
  let floorInter = 0, wallInter = 0, floorUnion = 0, wallUnion = 0;
  for (let i = 0; i < truth.floor.length; i++) {
    const tf = truth.floor[i] >= 128, tw = truth.wall[i] >= 128;
    if (tf && tw) { overlap++; continue; }
    const pf = pred.floor[i] >= 128, pw = pred.wall[i] >= 128;
    floor += Number(tf); wall += Number(tw);
    floorAsWall += Number(tf && pw); wallAsFloor += Number(tw && pf);
    floorMiss += Number(tf && !pf); wallMiss += Number(tw && !pw);
    floorInter += Number(tf && pf); wallInter += Number(tw && pw);
    floorUnion += Number(tf || pf); wallUnion += Number(tw || pw);
  }
  if (!floor || !wall) throw new Error("Missing floor or wall pixels in the reference");
  return { floorIoU: floorInter / floorUnion, wallIoU: wallInter / wallUnion, floorAsWall: floorAsWall / floor,
    wallAsFloor: wallAsFloor / wall, floorMiss: floorMiss / floor, wallMiss: wallMiss / wall, overlap, floor, wall };
}

function rawMasks(raw: Result, width: number, height: number, truth: Record<Surface, Mask> | null) {
  const floor = new Uint8ClampedArray(width * height), wall = floor.slice();
  const floorClasses: Record<number, number> = {}, wallClasses: Record<number, number> = {};
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const n = y * width + x;
    const id = raw.classIds[Math.floor(y * raw.h / height) * raw.w + Math.floor(x * raw.w / width)];
    floor[n] = id === 3 ? 255 : 0;
    wall[n] = id === 0 ? 255 : 0;
    if (!truth) continue;
    if (truth.floor[n] >= 128 && truth.wall[n] < 128) floorClasses[id] = (floorClasses[id] ?? 0) + 1;
    if (truth.wall[n] >= 128 && truth.floor[n] < 128) wallClasses[id] = (wallClasses[id] ?? 0) + 1;
  }
  const top = (counts: Record<number, number>) => Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return { masks: { floor, wall }, floorClasses: top(floorClasses), wallClasses: top(wallClasses) };
}

function png(mask: Mask, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const pixels = ctx.createImageData(width, height);
  for (let i = 0; i < mask.length; i++) {
    pixels.data.fill(mask[i], i * 4, i * 4 + 3);
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas.toDataURL("image/png");
}

async function measure(ref: Reference | null, side: number, repeats: number, dump = false) {
  const file = document.querySelector<HTMLInputElement>("input")!.files![0];
  const { pixels, canvas } = await decodePhoto(file);
  const { width, height } = pixels;
  const truth = ref ? await referenceMasks(ref, width, height) : null;
  const times = [];
  let raw = await infer(canvas, side);
  for (let run = 0; run < repeats; run++) {
    if (run) raw = await infer(canvas, side);
    times.push({ onnx: raw.runMs, worker: raw.ms, roundTrip: raw.roundTripMs });
  }
  const started = performance.now();
  const detected = roomFromSegmentation(raw, pixels);
  const postMs = performance.now() - started;
  // дял от снимката и дял на „меките“ пиксели (алфа 1–254, т.е. несигурност 0,3–0,7) в маската
  const stats = (mask: Mask) => {
    let on = 0, soft = 0;
    for (const v of mask) { on += Number(v >= 128); soft += Number(v > 0 && v < 255); }
    return { share: on / mask.length, soft: soft / Math.max(1, on) };
  };
  const confidence = { floor: stats(detected.own.masks.floor), wall: stats(detected.own.masks.wall), uncertain: detected.uncertain ?? null };
  const only = refineMasks(raw, pixels);
  const colour = roomFromSegmentation(null, pixels);
  const argmax = rawMasks(raw, width, height, truth);
  const compareWithRef = (masks: Record<Surface, Mask>) => truth ? compare(masks, truth) : null;
  let wallLead35 = null, floorLead35 = null, rugBlock = null, rugAndWall = null, rugAndBoth = null, rugToFloor = null, wallLeadIfLow = null, combined = null, baseWallShare = null;
  if (truth && side === 640) {
    // Диагностични проби, само тук. Сайтът не се променя (О10, docs/plans/visualizer-eval.md).
    const area = raw.w * raw.h;
    // слабите пиксели се вдигат над прага само там, където класът и без това води сред всички класове на модела
    const lead = (groups: Uint8Array, cls: number, group: number) => {
      for (let i = 0; i < area; i++) {
        if (raw.classIds[i] === cls && groups[group * area + i] >= Math.round(0.35 * 255)) {
          groups[group * area + i] = Math.max(groups[group * area + i], Math.round(0.52 * 255));
        }
      }
    };
    // килимът като преграда и за пода по цвят: групата „завеса/щора“ (block) се сменя с max(block, килим)
    const rug = (groups: Uint8Array) => {
      for (let i = 0; i < area; i++) groups[6 * area + i] = Math.max(groups[6 * area + i], groups[5 * area + i]);
    };
    const variant = (...steps: ((groups: Uint8Array) => void)[]) => {
      const groups = raw.groups.slice();
      for (const step of steps) step(groups);
      return compareWithRef(roomFromSegmentation({ ...raw, groups }, pixels).own.masks);
    };
    wallLead35 = variant((g) => lead(g, 0, 1));
    floorLead35 = variant((g) => lead(g, 3, 0));
    rugBlock = variant(rug);
    rugAndWall = variant(rug, (g) => lead(g, 0, 1));
    rugAndBoth = variant(rug, (g) => lead(g, 0, 1), (g) => lead(g, 3, 0));
    // килимът като под, само когато моделът почти не вижда под (под 4 % от снимката), а „килим“ води на поне 10 %
    const share = (cls: number) => raw.classIds.reduce((sum, id) => sum + Number(id === cls), 0) / area;
    const rugFloor = (groups: Uint8Array) => {
      if (share(3) >= 0.04 || share(28) < 0.1) return;
      for (let i = 0; i < area; i++) groups[i] = Math.max(groups[i], groups[5 * area + i]);
    };
    // вдигането на слабата стена само когато стената от модела е малка (под 25 % от снимката)
    const baseWall = detected.own.masks.wall.reduce((sum, v) => sum + Number(v >= 128), 0) / detected.own.masks.wall.length;
    const wallIfLow = (groups: Uint8Array) => { if (baseWall < 0.25) lead(groups, 0, 1); };
    baseWallShare = baseWall;
    rugToFloor = variant(rugFloor);
    wallLeadIfLow = variant(wallIfLow);
    combined = variant(rugFloor, wallIfLow);
  }
  return {
    side, input: raw.input, output: [raw.w, raw.h], size: [width, height], times, postMs, result: detected.result, confidence,
    raw: compareWithRef(argmax.masks), refined: compareWithRef(only), final: compareWithRef(detected.own.masks),
    colour: compareWithRef(colour.own.masks), wallLead35, floorLead35, rugBlock, rugAndWall, rugAndBoth, rugToFloor, wallLeadIfLow, combined, baseWall: baseWallShare, rawTop: { floor: argmax.floorClasses, wall: argmax.wallClasses },
    ...(dump && { masks: Object.fromEntries(surfaces.map((surface) => [surface, png(detected.own.masks[surface], width, height)])) }),
  };
}

function checkPlaneRouting() {
  const canvas = document.createElement("canvas");
  canvas.width = 120; canvas.height = 120;
  const pixels = canvas.getContext("2d")!.createImageData(120, 120);
  pixels.data.fill(255);
  const empty = () => new Uint8ClampedArray(14_400);
  const masks = { width: 120, height: 120, floor: empty(), wall: empty(), front: empty(), door: empty(), block: empty(), smooth: empty() };
  masks.wall.fill(255, 0, 7_200);
  masks.floor.fill(255, 7_200);
  const scene = ownScene(canvas, ownState(pixels, masks, "model", cameraFor(pixels, masks.floor)), "probe");
  const image = document.createElement("canvas");
  const result = Object.fromEntries(surfaces.map((surface) => {
    const material = { tile: { src: surface, widthMm: 300, heightMm: 300, grout: [0, 0, 0], groutMm: 1 } };
    const draws = buildItems({ ...scene, hasFront: !!scene.front }, [{ id: surface, surface, material } as StudioLayer], new Map([[surface, image]]));
    const planes = draws.flatMap((item) => "plane" in item ? [item.plane] : []);
    return [surface, planes];
  }));
  return {
    ...result,
    floorMask: (scene.planes.find((plane) => plane.key === "floor")?.mask as { data: Mask } | undefined)?.data === masks.floor,
    wallsKeepTheirMask: scene.planes.filter((plane) => plane.key.startsWith("wall")).every((plane) =>
      plane.mask && "data" in plane.mask && Array.from(plane.mask.data as Mask).every((value, i) => value === 0 || masks.wall[i] === value)),
  };
}

Object.assign(window, { evalSurfaces: { measure, checkPlaneRouting } });
