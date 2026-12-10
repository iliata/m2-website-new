import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  origin: { type: "string", default: "http://127.0.0.1:3275" },
  show: { type: "boolean", default: false },
} });
if (positionals.length !== 1) throw new Error('Usage: node scripts/visualizer/capture-surfaces.mjs "original-photo.jpg" [--show]');
const origin = new URL(values.origin);
if (origin.origin !== values.origin || origin.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(origin.hostname)) {
  throw new Error("Use a local HTTP visualizer origin without a trailing slash.");
}
const originalPath = resolve(positionals[0]);
const hash = createHash("sha256");
for await (const chunk of createReadStream(originalPath)) hash.update(chunk);
const digest = hash.digest("hex");
const filename = basename(originalPath, extname(originalPath)).replace(/[^\p{L}\p{N}_.-]+/gu, "-").slice(0, 60) || "photo";
const output = resolve("reports/visualizer-eval/captures", `${filename}-${digest.slice(0, 10)}-${Date.now()}`);
const ready = async () => {
  try { return (await fetch(new URL("/robots.txt", origin), { signal: AbortSignal.timeout(1500), redirect: "error" })).ok; }
  catch { return false; }
};
let server, browser;
try {
  if (!(await ready())) {
    if (origin.hostname !== "127.0.0.1" || !origin.port) throw new Error("Start the local visualizer at the supplied origin first.");
    server = spawn(process.execPath, ["--import", "./tests/e2e-smoke/loopback.mjs", "node_modules/next/dist/bin/next",
      "start", "--hostname", origin.hostname, "--port", origin.port], {
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", M2_IMAGES_UNOPTIMIZED: "1" },
      stdio: "inherit",
    });
    for (let attempt = 0; !(await ready()); attempt++) {
      if (attempt === 60 || server.exitCode !== null) throw new Error("Local server failed to start. Build this branch first.");
      await sleep(250);
    }
  }
  browser = await chromium.launch({ headless: !values.show, args: [
    "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-background-networking",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
  ] });
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.route("**/*", (route) => {
    const request = route.request();
    return new URL(request.url()).origin === origin.origin && ["GET", "HEAD"].includes(request.method()) ? route.continue() : route.abort();
  });
  await context.routeWebSocket("**/*", (socket) => socket.close());
  await context.addInitScript(() => { window.__vzEval = {}; });
  const page = await context.newPage();
  await page.goto(new URL("/vizualizator", origin).href);
  const started = Date.now();
  await page.locator('[data-testid="vz-upload"]').setInputFiles(originalPath);
  await page.waitForFunction(() => window.__vzEval?.own && document.querySelector(".vz-work"), null, { timeout: 120_000 });
  const detected = await page.evaluate(() => {
    const own = window.__vzEval.own;
    const root = document.querySelector(".vz-work");
    const { width, height } = own.pixels;
    const result = { width, height, auto: root.dataset.auto, workerMs: Number(root.dataset.segMs) || null, masks: {} };
    for (const surface of ["floor", "wall"]) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      const buffer = ctx.createImageData(width, height);
      for (let i = 0; i < width * height; i++) {
        buffer.data.fill(own.masks[surface][i], i * 4, i * 4 + 3);
        buffer.data[i * 4 + 3] = 255;
      }
      ctx.putImageData(buffer, 0, 0);
      result.masks[surface] = canvas.toDataURL("image/png");
    }
    return result;
  });
  const { masks, ...metadata } = detected;
  await mkdir(output, { recursive: true });
  for (const [surface, data] of Object.entries(masks)) {
    await writeFile(join(output, surface + ".png"), Buffer.from(data.split(",")[1], "base64"));
  }
  const capture = { originalPath, sha256: digest, ...metadata, totalMs: Date.now() - started, capturedAt: new Date().toISOString() };
  await writeFile(join(output, "capture.json"), JSON.stringify(capture, null, 2) + "\n");
  console.log(`Captured ${capture.width} × ${capture.height}, ${capture.auto}, worker ${capture.workerMs ?? "n/a"} ms\n${output}`);
  if (values.show) {
    console.log("Close the visualizer tab when finished.");
    await page.waitForEvent("close", { timeout: 0 });
  }
} finally {
  await browser?.close();
  server?.kill();
}
