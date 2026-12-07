/**
 * Измерване на разпознаването върху истински снимки: под и стени срещу ръчно очертани маски.
 *
 *   PLAYWRIGHT_BROWSERS_PATH=D:/dev-cache/ms-playwright node scripts/visualizer/eval-detect.mjs <етикет> [--render] [--floor=<id>] [--cpu=4] [--rooms]
 *
 * Кара истинската страница /vizualizator в Chromium (същият модел и същата обработка като при посетителя), качва
 * всяка снимка от test-photos/rooms/ и чете маските от страницата (window.__vzEval, виж RoomStudio.tsx).
 * Еталонът: test-photos/eval/ref/p<N>-floor.png и p<N>-wall.png (правят се с eval-refs.mjs от многоъгълници).
 *   под  = само видимите дъски/настилка; мебели, килими и предмети НЕ са под;
 *   стена = видимата стена; врати, прозорци, картини, мебели и таван НЕ са стена.
 * IoU = сечение ÷ обединение при праг 50 %.
 *
 * Изход: screenshots/polish-r6/vizualizator/eval-<етикет>.json и лист eval-<етикет>.jpg (снимка | под | стена);
 * маските и рендерите в пълен размер: D:/dev-cache/viz-eval/<етикет>/.
 *   --render   слага и под (първия от списъка или --floor=<id>) и пази картинката на стаята
 *   --rooms    рендерира и примерните стаи със същия под (само картинки)
 *   --cpu=N    забавя процесора N пъти (приблизително телефон) и мери времето на модела
 */
import { mkdirSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const args = process.argv.slice(2);
const tag = args.find((a) => !a.startsWith("--")) ?? "run";
const flag = (name) => args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`))?.split("=")[1] ?? (args.includes(`--${name}`) ? "1" : undefined);
const origin = flag("origin") ?? "http://localhost:3000";
const render = !!flag("render");
const floorId = flag("floor");
const cpu = Number(flag("cpu") ?? 1);
const SRC = "test-photos/rooms";
const REF = "test-photos/eval/ref";
const WORK = `D:/dev-cache/viz-eval/${tag}`;
const OUT = "screenshots/polish-r6/vizualizator";
mkdirSync(WORK, { recursive: true });
mkdirSync(OUT, { recursive: true });

const photos = readdirSync(SRC).filter((f) => /\.(jfif|jpe?g|png|webp)$/i.test(f)).sort();
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => { window.__vzEval = {}; });
const page = await context.newPage();
page.on("pageerror", (e) => console.log("pageerror", String(e)));
if (cpu > 1) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
}

const settle = async () => {
  await page.waitForFunction(() => !document.querySelector(".vz-busy") && (document.querySelector(".vz-work")?.getAttribute("data-pending") ?? "0") === "0", null, { timeout: 300000 });
  await page.waitForTimeout(500);
};
const pickFloor = async () => {
  const item = floorId ? page.locator(`.vz-list .vz-item[data-material="${floorId}"]`) : page.locator(".vz-list .vz-item").first();
  if (floorId && !(await item.count())) {
    // продуктът е по-надолу в списъка: търси се по кода
    while (!(await item.count()) && (await page.locator(".vz-more").count())) await page.locator(".vz-more").click();
  }
  await item.scrollIntoViewIfNeeded();
  await item.click();
  await settle();
};
const canvasPng = async (file) => {
  const url = await page.evaluate(() => document.querySelector(".vz-canvas").toDataURL("image/png"));
  writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
};

async function iou(maskFile, refFile) {
  if (!existsSync(refFile)) return null;
  const a = await sharp(maskFile).greyscale().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(refFile).greyscale().resize(a.info.width, a.info.height, { fit: "fill" }).raw().toBuffer();
  let inter = 0, union = 0, pred = 0, ref = 0;
  for (let i = 0; i < a.data.length; i++) {
    const p = a.data[i] >= 128, r = b[i] >= 128;
    if (p) pred++;
    if (r) ref++;
    if (p && r) inter++;
    if (p || r) union++;
  }
  return { iou: union ? +(inter / union).toFixed(3) : 1, precision: pred ? +(inter / pred).toFixed(3) : 0, recall: ref ? +(inter / ref).toFixed(3) : 0 };
}

const rows = [];
const tiles = [];
for (let n = 0; n < photos.length; n++) {
  const name = `p${n + 1}`;
  await page.goto(`${origin}/vizualizator`, { waitUntil: "networkidle" });
  const started = Date.now();
  await page.locator('[data-testid="vz-upload"]').setInputFiles(path.join(SRC, photos[n]));
  await page.waitForSelector(".vz-work", { timeout: 300000 });
  await settle();
  const total = Date.now() - started;
  const root = page.locator(".vz-work");
  const info = { auto: await root.getAttribute("data-auto"), segMs: Number(await root.getAttribute("data-seg-ms")) };
  const masks = await page.evaluate(() => {
    const own = window.__vzEval.own;
    const { width, height } = own.pixels;
    const out = { width, height };
    for (const key of ["floor", "wall", "front", "door"]) {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      const ctx = c.getContext("2d");
      const image = ctx.createImageData(width, height);
      const m = own.masks[key];
      for (let i = 0; i < m.length; i++) {
        image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = m[i];
        image.data[i * 4 + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
      out[key] = c.toDataURL("image/png");
    }
    return out;
  });
  for (const key of ["floor", "wall", "front", "door"]) writeFileSync(`${WORK}/${name}-${key}.png`, Buffer.from(masks[key].split(",")[1], "base64"));
  const floor = await iou(`${WORK}/${name}-floor.png`, `${REF}/${name}-floor.png`);
  const wall = await iou(`${WORK}/${name}-wall.png`, `${REF}/${name}-wall.png`);
  rows.push({ photo: name, file: photos[n], size: [masks.width, masks.height], ...info, totalMs: total, floor, wall });
  console.log(name, info.auto, `seg ${info.segMs} ms`, `total ${total} ms`, "floor", JSON.stringify(floor), "wall", JSON.stringify(wall));
  if (render) {
    await pickFloor();
    await canvasPng(`${WORK}/${name}-render.png`);
  }
  // лист: снимката с оцветени маски (зелено = под, синьо = стена; червен контур = еталонът)
  const W = 360, H = Math.round((W * masks.height) / masks.width);
  const photo = await sharp(path.join(SRC, photos[n])).resize(W, H, { fit: "fill" }).removeAlpha().raw().toBuffer();
  const load = async (file) => (existsSync(file) ? sharp(file).greyscale().resize(W, H, { fit: "fill" }).raw().toBuffer() : Buffer.alloc(W * H));
  for (const key of ["floor", "wall"]) {
    const pred = await load(`${WORK}/${name}-${key}.png`), ref = await load(`${REF}/${name}-${key}.png`);
    const out = Buffer.from(photo);
    for (let i = 0; i < W * H; i++) {
      const p = pred[i] >= 128, r = ref[i] >= 128;
      // вярно = зелено, излишно = червено, пропуснато = синьо
      const c = p && r ? [40, 200, 80] : p ? [230, 50, 50] : r ? [50, 90, 240] : null;
      if (c) for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.round(out[i * 3 + k] * 0.45 + c[k] * 0.55);
    }
    tiles.push({ input: await sharp(out, { raw: { width: W, height: H, channels: 3 } }).resize(W, 300, { fit: "contain", background: "#222" }).png().toBuffer(), left: (key === "floor" ? 0 : 1) * (W + 6), top: n * 306 });
  }
}

if (flag("rooms")) {
  for (const room of ["hol", "spalnya", "kuhnya", "banya"]) {
    await page.goto(`${origin}/vizualizator`, { waitUntil: "networkidle" });
    await page.locator(`[data-room="${room}"]`).click();
    await page.waitForSelector(".vz-work", { timeout: 60000 });
    await settle();
    await pickFloor();
    await canvasPng(`${WORK}/room-${room}-render.png`);
    console.log("room", room);
  }
}
await browser.close();

const mean = (key) => {
  const v = rows.map((r) => r[key]?.iou).filter((x) => x !== undefined && x !== null);
  return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(3) : null;
};
const summary = { tag, cpu, date: new Date().toISOString(), meanFloorIoU: mean("floor"), meanWallIoU: mean("wall"), meanSegMs: Math.round(rows.reduce((a, r) => a + (r.segMs || 0), 0) / rows.length), rows };
writeFileSync(`${OUT}/eval-${tag}.json`, JSON.stringify(summary, null, 1));
await sharp({ create: { width: 2 * 360 + 6, height: photos.length * 306, channels: 3, background: "#222" } }).composite(tiles).jpeg({ quality: 82 }).toFile(`${OUT}/eval-${tag}.jpg`);
console.log("mean floor IoU", summary.meanFloorIoU, "mean wall IoU", summary.meanWallIoU, "mean seg ms", summary.meanSegMs);
