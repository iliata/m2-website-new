/**
 * Оценка „докосни пода“ (О10): SAM 2.1 с точки срещу сегашния модел с четката. Само за измерване.
 *
 *   node scripts/visualizer/eval-taps.mjs --variant tiny-q8 --legacy-dir D:/m2-website-new/test-photos
 *   варианти: tiny-q8, tiny-q4f16, small-q8 (SAM 2.1, ONNX от onnx-community) и current (сегашният модел + четка)
 *
 * Моделите се четат от --models-dir (по подразбиране D:/dev-cache/viz-models, извън git; как се теглят: виж
 * docs/plans/visualizer-eval.md). Всеки вариант е в отделен браузър, за да се мери паметта поотделно. Отчетът е в
 * reports/visualizer-eval/taps-<вариант>.json (извън git). Снимките не се копират никъде.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import { chromium } from "playwright";

const VARIANTS = {
  "tiny-q8": { dir: "sam21-tiny", encoder: "vision_encoder_quantized", decoder: "prompt_encoder_mask_decoder_quantized" },
  "tiny-q4f16": { dir: "sam21-tiny", encoder: "vision_encoder_q4f16", decoder: "prompt_encoder_mask_decoder_q4f16" },
  "small-q8": { dir: "sam21-small", encoder: "vision_encoder_quantized", decoder: "prompt_encoder_mask_decoder_quantized" },
  current: null,
};
const { values } = parseArgs({ options: {
  variant: { type: "string", default: "tiny-q8" }, "models-dir": { type: "string", default: "D:/dev-cache/viz-models" },
  "legacy-dir": { type: "string" }, only: { type: "string" }, "max-clicks": { type: "string", default: "10" },
  "brush-limit": { type: "string", default: "40" }, pick: { type: "string", default: "sam" }, out: { type: "string" },
} });
assert(values.variant in VARIANTS, `Unknown variant ${values.variant}`);
const variant = VARIANTS[values.variant];
const references = JSON.parse(await readFile(new URL("./eval-surfaces-refs.json", import.meta.url), "utf8"));
const png = async (file) => "data:image/png;base64," + (await readFile(file)).toString("base64");
if (values["legacy-dir"]) {
  const folder = values["legacy-dir"];
  const names = ["images (1).jfif", "images (2).jfif", "images (3).jfif", "images (4).jfif", "images (5).jfif", "images.jfif"];
  for (const [i, name] of names.entries()) {
    const ref = join(folder, "eval", "ref", `p${i + 1}`);
    references.push({ file: join(folder, "rooms", name), case: `historical ${i + 1}`, historical: true,
      png: await Promise.all([png(ref + "-floor.png"), png(ref + "-wall.png")]) });
  }
}
const files = references.filter(({ file }) => !values.only || file.includes(values.only));
assert(files.length, "No selected photos");

const seg = new URL("../../public/visualizer/seg/", import.meta.url);
const bundle = await build({ entryPoints: ["scripts/visualizer/eval-taps-browser.ts"], platform: "browser", bundle: true, write: false,
  format: "esm", external: ["/visualizer/seg/*"] });
const routes = new Map([
  ["/", ["text/html", '<!doctype html><meta charset="utf-8"><input type="file"><script type="module" src="/eval.js"></script>']],
  ["/eval.js", ["text/javascript", bundle.outputFiles[0].contents]],
]);
for (const name of await readdir(seg)) {
  const mime = name.endsWith(".mjs") ? "text/javascript" : name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream";
  routes.set(`/visualizer/seg/${name}`, [mime, await readFile(new URL(name, seg))]);
}
const modelBytes = {};
if (variant) {
  for (const name of [variant.encoder, variant.decoder]) for (const ext of [".onnx", ".onnx_data"]) {
    const file = join(values["models-dir"], variant.dir, name + ext);
    routes.set(`/models/${name}${ext}`, ["application/octet-stream", await readFile(file)]);
    modelBytes[name + ext] = (await stat(file)).size;
  }
}
const server = createServer((request, response) => {
  const entry = routes.get(request.url);
  if (request.method !== "GET" || !entry) { response.writeHead(404).end(); return; }
  response.writeHead(200, { "Content-Type": entry[0] }).end(entry[1]);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ args: ["--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"] });
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.on("console", (m) => { if (m.type() === "error") console.log("browser:", m.text()); });
  await page.goto(origin);
  await page.waitForFunction(() => "evalTaps" in window);
  const cdp = await browser.newBrowserCDPSession();
  const memory = async () => {
    const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
    const ids = processInfo.filter(({ type }) => type === "renderer").map(({ id }) => id);
    if (!ids.length || process.platform !== "win32") return null;
    const command = `Get-Process -Id ${ids.join(",")} -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet64,PeakWorkingSet64 | ConvertTo-Json -Compress`;
    const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", command], { encoding: "utf8" }).trim();
    return out ? [JSON.parse(out)].flat().map((p) => ({ id: p.Id, mib: Math.round(p.WorkingSet64 / 2 ** 20), peakMib: Math.round(p.PeakWorkingSet64 / 2 ** 20) })) : [];
  };
  const initialMemory = await memory();
  const load = variant ? await page.evaluate(([e, d]) => window.evalTaps.loadSam(e, d), [variant.encoder, variant.decoder]) : null;
  if (load) console.log("loaded", JSON.stringify(load));
  const loadedMemory = await memory();
  const rows = [];
  for (const { file, case: note, historical, ...reference } of files) {
    await page.locator("input").setInputFiles(file);
    const result = await page.evaluate(([ref, options]) => window.evalTaps.measure(ref, options),
      [reference, { maxClicks: Number(values["max-clicks"]), brushLimit: Number(values["brush-limit"]), current: !variant, pick: values.pick }]);
    rows.push({ file: historical ? basename(file) : file, case: note, historical: !!historical, ...result });
    const s = result.sam?.taps, c = result.current;
    console.log(basename(file).padEnd(24), s ? `floor ${s.floor?.curve.slice(0, 3).map((x) => x.toFixed(3)).join(" ")} @${s.floor?.reachedAt}  wall ${s.wall?.curve.slice(0, 3).map((x) => x.toFixed(3)).join(" ")} @${s.wall?.reachedAt}  enc ${Math.round(result.sam.encoderMs)}ms`
      : `floor ${c.floor.start.toFixed(3)}→${c.floor.final.toFixed(3)} ${c.floor.dabs} dabs  wall ${c.wall.start.toFixed(3)}→${c.wall.final.toFixed(3)} ${c.wall.dabs} dabs`);
  }
  const report = { variant: values.variant, pick: values.pick, browser: browser.version(), modelBytes, load, initialMemory, loadedMemory, finalMemory: await memory(), rows };
  const output = resolve(values.out ?? `reports/visualizer-eval/taps-${values.variant}${values.pick === "best" ? "-best" : ""}.json`);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log("Wrote", output);
} finally {
  await browser?.close();
  server.close();
}
