#!/usr/bin/env node
// Render a code-drawn scene to PNG frames through the machine's own Chrome.
// Zero dependencies: needs Node 22+ (global WebSocket) and an installed Chrome or Edge.
//
// The scene page must expose:  window.__scene = { renderAt(p) }   // p in 0..1, may return a Promise
//
// Usage:
//   node render-frames.mjs --url http://127.0.0.1:8080/scene.html --out frames --frames 180
//   node render-frames.mjs --url http://127.0.0.1:8080/scene.html --out review --at 0,0.25,0.5,0.75,1
// Options: --width 1920 --height 1080 --chrome "<path to chrome>"
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return a;
}, []));
const url = args.url;
if (!url) { console.error('Missing --url'); process.exit(1); }
const out = args.out || 'frames';
const W = Number(args.width || 1920), H = Number(args.height || 1080);
const at = args.at ? String(args.at).split(',').map(Number) : null;
const N = Number(args.frames || 180);
const points = at || Array.from({ length: N }, (_, i) => (N === 1 ? 0 : i / (N - 1)));

const CANDIDATES = [
  args.chrome,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);
const chrome = CANDIDATES.find(p => existsSync(p));
if (!chrome) { console.error('No Chrome or Edge found. Pass --chrome "<path>".'); process.exit(1); }

const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(chrome, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'scene-'))}`,
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--mute-audio',
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist',
  `--window-size=${W},${H}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    target = list.find(t => t.type === 'page');
  } catch { await sleep(200); }
}
if (!target) { console.error('Chrome did not start.'); proc.kill(); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map(); const waiters = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method) waiters.filter(w => w.method === m.method).forEach(w => w.resolve(m));
});
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, m => m.error ? rej(new Error(m.error.message)) : res(m.result));
  ws.send(JSON.stringify({ id: i, method, params }));
});
const once = method => new Promise(resolve => waiters.push({ method, resolve }));
const evaluate = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'evaluate failed');
  return r.result.value;
};

try {
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const loaded = once('Page.loadEventFired');
  await send('Page.navigate', { url });
  await loaded;
  await evaluate(`new Promise((res, rej) => { const t0 = Date.now(); (function w(){
    if (window.__scene && typeof window.__scene.renderAt === 'function') return document.fonts.ready.then(() => res(true));
    if (Date.now() - t0 > 15000) return rej(new Error('window.__scene.renderAt not found'));
    setTimeout(w, 50); })(); })`);
  mkdirSync(out, { recursive: true });
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    await evaluate(`Promise.resolve(window.__scene.renderAt(${p})).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))`);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    const name = at ? `p-${p.toFixed(3)}.png` : `${String(i + 1).padStart(4, '0')}.png`;
    writeFileSync(join(out, name), Buffer.from(data, 'base64'));
    if (!at && (i % 30 === 0 || i === points.length - 1)) console.log(`frame ${i + 1}/${points.length}`);
  }
  console.log(`done: ${points.length} frame(s) in ${out}`);
} catch (err) {
  console.error(err.message); process.exitCode = 1;
} finally {
  ws.close(); proc.kill();
}
