/**
 * Огледалото на снимките от m2-bg.com (docs/IMAGES.md). Една команда = една стъпка; всичко продължава оттам,
 * докъдето е стигнало (манифестът пази състоянието на всеки адрес).
 *
 *   node scripts/images/mirror.mjs download [--list файл.json] [--limit N]   тегли оригиналите (2 наведнъж)
 *   node scripts/images/mirror.mjs optimize [--list файл.json] [--q80 pilot.json]   WebP 320/640/1200, q75 (+ 1200 q80 за q80: true)
 *   node scripts/images/mirror.mjs upload   [--list файл.json]                качва в R2 (S3 API, ключът от r2.env)
 *   node scripts/images/mirror.mjs map                                       .image-mirror/map.json за сайта
 *   node scripts/images/mirror.mjs status                                    обобщение на манифеста
 *
 * --list: JSON с масив от адреси (или от { url }); без него — всички от <state>/urls.json (collect-urls.mjs).
 * Папки (извън git): оригиналите и готовите файлове → M2_MIRROR_STORE (E:/m2-image-mirror), по съдържание
 * (sha256), в 256 подпапки; манифестът → M2_MIRROR_STATE (D:/dev-cache/image-mirror) с копие в STORE.
 * Ако E: изчезне по време на работа, скриптът записва манифеста на D: и спира с код 3; пуснете го пак по-късно.
 * Ключът за R2 се чете от <state>/r2.env (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) и не се печата.
 */
import { createHash, createHmac } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
export const CONFIG = {
  store: process.env.M2_MIRROR_STORE || "E:/m2-image-mirror",
  state: process.env.M2_MIRROR_STATE || "D:/dev-cache/image-mirror",
  seed: process.env.M2_MIRROR_SEED || "D:/dev-cache/product-images",
  base: process.env.M2_IMAGE_BASE || "https://pub-f68e1cbdac3141de9c97fcc1c8ba5426.r2.dev",
  bucket: "m2-images",
  archive: "m2-images-archive",
  widths: [320, 640, 1200],
  quality: 75,
  userAgent: "M2-website-image-mirror/1.0 (owner-authorised migration of m2-bg.com images; max 2 concurrent)",
  concurrency: 2,
  delayMs: 400,
  maxAttempts: 4,
  stopAfterFailures: 15,
  cacheControl: "public, max-age=31536000, immutable",
};
const URL_RE = /^https:\/\/m2-bg\.com\/img\/([A-Za-z0-9._-]+)$/;
const MANIFEST = path.join(CONFIG.state, "manifest.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class StoreGone extends Error {}
/** E: е включен; папката се прави при първото пускане */
function storeOk() {
  if (existsSync(CONFIG.store)) return true;
  if (!existsSync(path.parse(path.resolve(CONFIG.store)).root)) return false;
  try {
    mkdirSync(CONFIG.store, { recursive: true });
    return true;
  } catch {
    return false;
  }
}
function needStore() {
  if (!storeOk()) throw new StoreGone(`${CONFIG.store} не е достъпна (изключен диск?)`);
}

// ---------- манифест ----------
function loadManifest() {
  if (!existsSync(MANIFEST)) return { version: 1, updatedAt: null, entries: {} };
  return JSON.parse(readFileSync(MANIFEST, "utf8"));
}
function saveManifest(manifest) {
  manifest.updatedAt = new Date().toISOString();
  mkdirSync(CONFIG.state, { recursive: true });
  const tmp = `${MANIFEST}.tmp`;
  writeFileSync(tmp, JSON.stringify(manifest));
  renameSync(tmp, MANIFEST);
  if (storeOk()) {
    try {
      copyFileSync(MANIFEST, path.join(CONFIG.store, "manifest.json"));
    } catch {
      /* копието на E: е резервно; основното е на D: */
    }
  }
}

// ---------- избор на адреси ----------
function args() {
  const out = {};
  const a = process.argv.slice(3);
  for (let i = 0; i < a.length; i++) if (a[i].startsWith("--")) out[a[i].slice(2)] = a[i + 1]?.startsWith("--") || a[i + 1] === undefined ? true : a[++i];
  return out;
}
/** масив от адреси или { items: [{ url, q80? }] } (pilot.json); onlyQ80 → само редовете с q80: true */
function readList(file, onlyQ80 = false) {
  const list = JSON.parse(readFileSync(file, "utf8"));
  const rows = Array.isArray(list) ? list : list.items ?? list.urls;
  return rows.filter((x) => !onlyQ80 || x.q80).map((x) => (typeof x === "string" ? x : x.url));
}
function targets(opts) {
  const urls = opts.list ? readList(opts.list) : JSON.parse(readFileSync(path.join(CONFIG.state, "urls.json"), "utf8")).map((e) => e.url);
  const bad = urls.filter((u) => !URL_RE.test(u));
  if (bad.length) throw new Error(`Непознат вид адрес: ${bad.slice(0, 3).join(", ")}`);
  return opts.limit ? urls.slice(0, Number(opts.limit)) : urls;
}

// ---------- проверка на съдържанието ----------
export function sniff(buf) {
  if (buf.length < 12) return null;
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return { type: "image/webp", ext: "webp" };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (buf.readUInt32BE(0) === 0x89504e47) return { type: "image/png", ext: "png" };
  if (buf.toString("ascii", 0, 4) === "GIF8") return { type: "image/gif", ext: "gif" };
  if (buf.toString("ascii", 4, 8) === "ftyp" && /avi[fs]/.test(buf.toString("ascii", 8, 12))) return { type: "image/avif", ext: "avif" };
  return null;
}
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const origPath = (hash, ext) => `orig/${hash.slice(0, 2)}/${hash}.${ext}`;
const outPath = (hash, suffix) => `out/${hash.slice(0, 2)}/${hash}-${suffix}.webp`;

function storeWrite(rel, buf) {
  needStore();
  const full = path.join(CONFIG.store, rel);
  if (existsSync(full)) return;
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(`${full}.part`, buf);
  renameSync(`${full}.part`, full);
}

async function record(entry, buf, source) {
  const kind = sniff(buf);
  if (!kind) {
    const head = buf.toString("utf8", 0, 200).trim();
    Object.assign(entry, { status: "invalid", error: head.startsWith("<") ? "HTML вместо снимка" : "непознат вид файл" });
    return;
  }
  const hash = sha256(buf);
  const rel = origPath(hash, kind.ext);
  storeWrite(rel, buf);
  const meta = await sharp(buf).metadata();
  Object.assign(entry, { status: "ok", source, sha256: hash, path: rel, bytes: buf.length, type: kind.type, width: meta.width, height: meta.height, error: undefined });
}

// ---------- download ----------
async function download(opts) {
  needStore();
  const manifest = loadManifest();
  const todo = targets(opts).filter((url) => !["ok", "not_found"].includes(manifest.entries[url]?.status));
  console.log(`за теглене: ${todo.length}`);
  let failStreak = 0;
  let done = 0;
  let next = 0;
  let stop = null;
  let lastSave = Date.now();

  const one = async (url) => {
    const entry = (manifest.entries[url] ??= { url });
    const name = URL_RE.exec(url)[1];
    const seeded = path.join(CONFIG.seed, name);
    if (existsSync(seeded)) {
      const buf = readFileSync(seeded);
      if (sniff(buf)) {
        await record(entry, buf, "seed");
        return "seed";
      }
    }
    for (let attempt = 1; attempt <= CONFIG.maxAttempts; attempt++) {
      entry.attempts = (entry.attempts ?? 0) + 1;
      let res;
      try {
        res = await fetch(url, { headers: { "User-Agent": CONFIG.userAgent, Accept: "image/webp,image/*" }, redirect: "follow", signal: AbortSignal.timeout(30000) });
      } catch (error) {
        entry.error = String(error?.cause?.code ?? error?.message ?? error);
        await sleep(2000 * 2 ** attempt);
        continue;
      }
      if (res.status === 404 || res.status === 410) {
        await res.arrayBuffer().catch(() => {});
        Object.assign(entry, { status: "not_found", httpStatus: res.status, error: undefined });
        return "net";
      }
      if (res.status === 429 || res.status >= 500) {
        const retry = res.headers.get("retry-after");
        const wait = retry ? (Number(retry) ? Number(retry) * 1000 : Math.max(0, Date.parse(retry) - Date.now())) : 2000 * 2 ** attempt;
        await res.arrayBuffer().catch(() => {});
        entry.error = `HTTP ${res.status}`;
        console.error(`${res.status} ${name} — пауза ${Math.round(wait / 1000)} s`);
        await sleep(Math.min(wait, 300000));
        continue;
      }
      if (!res.ok) {
        await res.arrayBuffer().catch(() => {});
        Object.assign(entry, { status: "failed", httpStatus: res.status, error: `HTTP ${res.status}` });
        return "net";
      }
      const buf = Buffer.from(await res.arrayBuffer());
      entry.httpStatus = res.status;
      await record(entry, buf, "m2-bg.com");
      return "net";
    }
    entry.status = "failed";
    return "net";
  };

  const worker = async () => {
    while (!stop && next < todo.length) {
      const url = todo[next++];
      let how;
      try {
        how = await one(url);
      } catch (error) {
        if (error instanceof StoreGone || ["ENOENT", "EIO", "ENODEV", "EPERM"].includes(error?.code) && !storeOk()) {
          stop = new StoreGone(String(error.message));
          break;
        }
        manifest.entries[url] = { ...manifest.entries[url], url, status: "failed", error: String(error?.message ?? error) };
        how = "net";
      }
      const status = manifest.entries[url].status;
      failStreak = status === "failed" ? failStreak + 1 : 0;
      if (failStreak >= CONFIG.stopAfterFailures) stop = new Error(`${CONFIG.stopAfterFailures} поредни неуспеха — спирам`);
      done++;
      if (done % 100 === 0 || Date.now() - lastSave > 30000) {
        saveManifest(manifest);
        lastSave = Date.now();
        console.log(`${done}/${todo.length}`);
      }
      if (how === "net") await sleep(CONFIG.delayMs);
    }
  };
  await Promise.all(Array.from({ length: CONFIG.concurrency }, worker));
  saveManifest(manifest);
  report(manifest, todo);
  if (stop) {
    console.error(`СПРЯНО: ${stop.message}. Манифестът е записан в ${MANIFEST}; пуснете същата команда, за да продължи.`);
    process.exit(stop instanceof StoreGone ? 3 : 2);
  }
}

// ---------- optimize ----------
async function optimize(opts) {
  needStore();
  const manifest = loadManifest();
  const q80 = new Set(opts.q80 ? readList(opts.q80, true) : []);
  const urls = targets(opts).filter((url) => manifest.entries[url]?.status === "ok");
  const byHash = new Map();
  let made = 0;
  for (const url of urls) {
    const entry = manifest.entries[url];
    const wanted = [...CONFIG.widths.map((w) => ({ suffix: `w${w}`, w, q: CONFIG.quality })), ...(q80.has(url) ? [{ suffix: "w1200q80", w: 1200, q: 80 }] : [])];
    entry.variants ??= {};
    if (wanted.every((v) => entry.variants[v.suffix])) continue;
    needStore();
    let input = byHash.get(entry.sha256);
    if (!input) byHash.set(entry.sha256, (input = readFileSync(path.join(CONFIG.store, entry.path))));
    for (const v of wanted) {
      if (entry.variants[v.suffix]) continue;
      const rel = outPath(entry.sha256, v.suffix);
      const full = path.join(CONFIG.store, rel);
      let buf;
      if (existsSync(full)) buf = readFileSync(full);
      else {
        buf = await sharp(input).rotate().resize({ width: v.w, withoutEnlargement: true }).webp({ quality: v.q, effort: 5 }).toBuffer();
        storeWrite(rel, buf);
      }
      const meta = await sharp(buf).metadata();
      entry.variants[v.suffix] = { path: rel, bytes: buf.length, width: meta.width, height: meta.height, quality: v.q };
    }
    if (++made % 100 === 0) {
      saveManifest(manifest);
      console.log(`готови ${made}`);
    }
    byHash.delete(entry.sha256);
  }
  saveManifest(manifest);
  console.log(`оптимизирани: ${made}`);
}

// ---------- upload (S3 API с подпис SigV4, без външни пакети) ----------
function credentials() {
  const file = path.join(CONFIG.state, "r2.env");
  if (!existsSync(file)) throw new Error(`Липсва ${file} (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)`);
  const env = Object.fromEntries(
    readFileSync(file, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
    }),
  );
  for (const k of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]) if (!env[k]) throw new Error(`r2.env: липсва ${k}`);
  return env;
}
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
const encodeKey = (key) => key.split("/").map((p) => encodeURIComponent(p)).join("/");

async function putObject(creds, bucket, key, body, contentType, extra = {}) {
  const host = `${creds.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const pathname = `/${bucket}/${encodeKey(key)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const payloadHash = sha256(body);
  const headers = { host, "content-type": contentType, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate, ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k.toLowerCase(), v])) };
  const names = Object.keys(headers).sort();
  const canonical = ["PUT", pathname, "", ...names.map((n) => `${n}:${String(headers[n]).trim()}`), "", names.join(";"), payloadHash].join("\n");
  const scope = `${day}/auto/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(Buffer.from(canonical))].join("\n");
  const key4 = hmac(hmac(hmac(hmac(`AWS4${creds.R2_SECRET_ACCESS_KEY}`, day), "auto"), "s3"), "aws4_request");
  const signature = createHmac("sha256", key4).update(toSign).digest("hex");
  const auth = `AWS4-HMAC-SHA256 Credential=${creds.R2_ACCESS_KEY_ID}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}`;
  const { host: _h, ...send } = headers;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`https://${host}${pathname}`, { method: "PUT", headers: { ...send, Authorization: auth }, body }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (res.ok) return;
    const text = (await res.text()).slice(0, 200);
    if (res.status === 403 || res.status === 401) throw new Error(`R2 отказа достъп (${res.status}) за ${bucket}: ${text.replace(/<[^>]+>/g, " ").trim()}`);
    if (attempt === 4) throw new Error(`R2 ${res.status}: ${text}`);
    await sleep(1000 * 2 ** attempt);
  }
}

/** публичният ключ на вариант: m/<името на оригинала>/w640.webp */
export const publicKey = (url, suffix) => `m/${URL_RE.exec(url)[1]}/${suffix}.webp`;

async function upload(opts) {
  needStore();
  const creds = credentials();
  const manifest = loadManifest();
  const urls = targets(opts).filter((url) => {
    const e = manifest.entries[url];
    return e?.status === "ok" && e.variants && (CONFIG.widths.some((w) => e.variants[`w${w}`] && !e.uploaded?.[`w${w}`]) || !e.archived);
  });
  console.log(`за качване: ${urls.length}`);
  const archived = new Set(Object.values(manifest.entries).filter((e) => e.archived).map((e) => e.sha256));
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++];
      const entry = manifest.entries[url];
      needStore();
      entry.uploaded ??= {};
      // в R2 отиват само одобрените размери (q75); w1200q80 от пилота остава само на E:
      for (const suffix of CONFIG.widths.map((w) => `w${w}`)) {
        const v = entry.variants[suffix];
        if (!v || entry.uploaded[suffix]) continue;
        await putObject(creds, CONFIG.bucket, publicKey(url, suffix), readFileSync(path.join(CONFIG.store, v.path)), "image/webp", { "Cache-Control": CONFIG.cacheControl });
        entry.uploaded[suffix] = true;
      }
      if (!entry.archived && !archived.has(entry.sha256)) {
        archived.add(entry.sha256);
        await putObject(creds, CONFIG.archive, entry.path.replace(/^orig\/[0-9a-f]{2}\//, "orig/"), readFileSync(path.join(CONFIG.store, entry.path)), entry.type);
      }
      entry.archived = true;
      if (++done % 50 === 0) {
        saveManifest(manifest);
        console.log(`качени ${done}/${urls.length}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  saveManifest(manifest);
  await putObject(creds, CONFIG.archive, "manifest.json", readFileSync(MANIFEST), "application/json");
  console.log(`качени: ${done}; манифестът е и в ${CONFIG.archive}/manifest.json`);
}

// ---------- map за сайта ----------
function map() {
  const manifest = loadManifest();
  const images = {};
  for (const [url, e] of Object.entries(manifest.entries)) if (e.status === "ok" && CONFIG.widths.every((w) => e.uploaded?.[`w${w}`])) images[url] = URL_RE.exec(url)[1];
  const out = path.join(ROOT, ".image-mirror", "map.json");
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ base: CONFIG.base, widths: CONFIG.widths, generatedAt: new Date().toISOString(), images }));
  console.log(`${out}: ${Object.keys(images).length} снимки`);
}

// ---------- status ----------
function report(manifest, only) {
  const entries = only ? only.map((u) => manifest.entries[u] ?? { status: "not_attempted" }) : Object.values(manifest.entries);
  const count = {};
  for (const e of entries) count[e.status ?? "not_attempted"] = (count[e.status ?? "not_attempted"] ?? 0) + 1;
  const ok = entries.filter((e) => e.status === "ok");
  const sum = (f) => ok.reduce((a, e) => a + (f(e) ?? 0), 0);
  const mb = (b) => (b / 1048576).toFixed(1);
  console.log(JSON.stringify({
    statuses: count,
    originalMB: mb(sum((e) => e.bytes)),
    variantsMB: Object.fromEntries(CONFIG.widths.map((w) => [`w${w}`, mb(sum((e) => e.variants?.[`w${w}`]?.bytes))])),
    uploaded: ok.filter((e) => CONFIG.widths.every((w) => e.uploaded?.[`w${w}`])).length,
  }, null, 1));
}

const command = process.argv[2];
const opts = args();
const run = { download, optimize, upload, map: async () => map(), status: async () => report(loadManifest(), opts.list ? targets(opts) : undefined) }[command];
if (!run) {
  console.error("команда: download | optimize | upload | map | status");
  process.exit(1);
}
run(opts).catch((error) => {
  console.error(error instanceof StoreGone ? `СПРЯНО: ${error.message}. Пуснете същата команда по-късно.` : error);
  process.exit(error instanceof StoreGone ? 3 : 1);
});
