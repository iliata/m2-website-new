import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import { chromium } from "playwright";

const { values } = parseArgs({ options: {
  "legacy-dir": { type: "string" }, pick: { type: "string" },
  references: { type: "string" }, "masks-dir": { type: "string" },
  sides: { type: "string", default: "640,512,768" }, repeats: { type: "string", default: "3" },
  out: { type: "string", default: "reports/visualizer-eval/metrics.json" },
} });
const sides = values.sides.split(",").map(Number), repeats = Number(values.repeats);
assert(sides.every((side) => Number.isInteger(side) && side >= 64 && side % 32 === 0));
assert(Number.isInteger(repeats) && repeats > 0);
const references = JSON.parse(await readFile(values.references ?? new URL("./eval-surfaces-refs.json", import.meta.url), "utf8"));
const png = async (file) => "data:image/png;base64," + (await readFile(file)).toString("base64");
for (const ref of references) {
  if (ref.maskFiles) ref.png = await Promise.all(ref.maskFiles.map(png));
}
if (values["legacy-dir"]) {
  const folder = values["legacy-dir"];
  const names = ["images (1).jfif", "images (2).jfif", "images (3).jfif", "images (4).jfif", "images (5).jfif", "images.jfif"];
  const notes = ["Bright living room, rug", "Dim room, dark sofa and floor", "Dark green wall, timber slats and floor",
    "Portrait, rug covers almost all floor", "Empty room, panelling and reflective parquet", "Cluttered room, narrow floor"];
  for (const [i, name] of names.entries()) {
    const ref = join(folder, "eval", "ref", `p${i + 1}`);
    references.push({ file: join(folder, "rooms", name), case: notes[i], historical: true,
      png: await Promise.all([png(ref + "-floor.png"), png(ref + "-wall.png")]) });
  }
}
const files = references.filter(({ file }) => !values.pick || file.includes(values.pick));
assert(files.length, "No selected photos");
const root = new URL("../../public/visualizer/seg/", import.meta.url);
const worker = await readFile(new URL("seg-worker.mjs", root), "utf8");

// Instrument an in-memory copy. The deployed worker, model and preprocessing stay untouched.
function mark(source, text, changed) {
  assert(source.includes(text), `Instrumentation point missing: ${text}`);
  return source.replace(text, changed);
}
let diagnosticWorker = mark(worker, "    const output = await session.run", "    const runner = performance.now();\n    const output = await session.run");
diagnosticWorker = mark(diagnosticWorker, "    const logits = output.logits;", "    const runMs = performance.now() - runner;\n    const logits = output.logits;");
diagnosticWorker = mark(diagnosticWorker, "    const exp = new Float32Array(classes);", "    const exp = new Float32Array(classes);\n    const classIds = new Uint8Array(n);");
diagnosticWorker = mark(diagnosticWorker, "if (v > max) max = v;", "if (v > max) { max = v; classIds[i] = c; }");
diagnosticWorker = mark(diagnosticWorker, "h, groups, ms:", "h, groups, runMs, classIds, ms:");
diagnosticWorker = mark(diagnosticWorker, "[groups.buffer]", "[groups.buffer, classIds.buffer]");

const bundle = await build({ entryPoints: ["scripts/visualizer/eval-surfaces-browser.ts"], platform: "browser", bundle: true, write: false });
const scripts = new Map([
  ["/", ["text/html", '<!doctype html><meta charset="utf-8"><input type="file"><script src="/eval.js"></script>']],
  ["/eval.js", ["text/javascript", bundle.outputFiles[0].contents]],
  ["/eval-worker.mjs", ["text/javascript", diagnosticWorker]],
]);
for (const name of await readdir(root)) {
  if (name === "seg-worker.mjs") continue;
  const mime = name.endsWith(".mjs") ? "text/javascript" : name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream";
  scripts.set(`/visualizer/seg/${name}`, [mime, await readFile(new URL(name, root))]);
}
const server = createServer((request, response) => {
  const entry = scripts.get(request.url);
  if (request.method !== "GET" || !entry) { response.writeHead(404).end(); return; }
  response.writeHead(200, { "Content-Type": entry[0] }).end(entry[1]);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ args: ["--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"] });
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.goto(origin);
  const cdp = await browser.newBrowserCDPSession();
  const memory = async () => {
    if (process.platform !== "win32") return null;
    const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
    const ids = processInfo.filter(({ type }) => type === "renderer").map(({ id }) => id);
    if (!ids.length) return null;
    const command = `Get-Process -Id ${ids.join(",")} -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet64,PeakWorkingSet64 | ConvertTo-Json -Compress`;
    const result = execFileSync("powershell.exe", ["-NoProfile", "-Command", command], { encoding: "utf8" }).trim();
    return result ? [JSON.parse(result)].flat() : [];
  };
  const initialMemory = await memory();
  const planeRouting = await page.evaluate(() => window.evalSurfaces.checkPlaneRouting());
  assert.deepEqual(planeRouting.floor, ["floor"]);
  assert(planeRouting.wall.length && planeRouting.wall.every((key) => key.startsWith("wall")));
  assert(planeRouting.floorMask && planeRouting.wallsKeepTheirMask);
  await page.locator("input").setInputFiles(files[0].file);
  const cold = await page.evaluate(() => window.evalSurfaces.measure(null, 640, 1));
  const warmMemory = await memory();
  const rows = [];
  if (values["masks-dir"]) await mkdir(values["masks-dir"], { recursive: true });
  for (const { file, case: note, historical, ...reference } of files) {
    await page.locator("input").setInputFiles(file);
    for (const side of sides) {
      const { masks, ...result } = await page.evaluate(([ref, side, repeats, dump]) => window.evalSurfaces.measure(ref, side, repeats, dump),
        [reference, side, repeats, !!values["masks-dir"]]);
      for (const [surface, data] of Object.entries(masks ?? {})) {
        await writeFile(join(values["masks-dir"], `${basename(file)}-${side}-${surface}.png`), Buffer.from(data.split(",")[1], "base64"));
      }
      rows.push({ file: historical ? basename(file) : file, case: note, historical: !!historical, ...result, memory: side === 640 ? await memory() : null });
      console.log(basename(file), side, result.result, result.final.floorIoU.toFixed(3), result.final.wallIoU.toFixed(3),
        "cross", result.final.floorAsWall.toFixed(3), result.final.wallAsFloor.toFixed(3));
    }
  }
  const report = { browser: browser.version(), repeats, planeRouting, cold: { input: cold.input, ...cold.times[0] },
    initialMemory, warmMemory, finalMemory: await memory(), rows };
  const output = resolve(values.out);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log("Wrote", output);
} finally {
  await browser?.close();
  server.close();
}
