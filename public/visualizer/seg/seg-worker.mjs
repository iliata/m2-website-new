// Разпознаването на под и стени за визуализатора. Работи изцяло в браузъра: снимката не излиза от устройството.
// Моделът (EfficientViT-Seg-B1, Apache-2.0) и onnxruntime-web (MIT) са в същата папка; нищо не се тегли от чужд адрес.
// Описание: docs/VISUALIZER.md, лицензи: docs/ASSETS.md.
const CACHE = "m2-viz-seg-v1";
const FILES = { model: "room-seg.onnx", wasm: "ort-wasm-simd-threaded.wasm" };
// Класовете на ADE20K, които ни трябват → групи: 0 под, 1 стена, 2 врата, 3 прозорец, 4 таван, 5 килим,
// 6 завеса, щора или стъклена врата (там не се слага врата или санитария)
const GROUP_OF = { 3: 0, 0: 1, 14: 2, 8: 3, 5: 4, 28: 5, 18: 6, 63: 6, 58: 6 };
const GROUPS = 7;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

let session = null;
let loading = null;

async function download(base, name, progress) {
  const url = base + name;
  let cache = null;
  try { cache = await caches.open(CACHE); } catch { /* няма кеш (частен режим) */ }
  const hit = cache ? await cache.match(url) : undefined;
  if (hit) {
    const buffer = await hit.arrayBuffer();
    progress(buffer.byteLength, true);
    return buffer;
  }
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error("download " + response.status);
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    progress(value.byteLength, false);
  }
  const buffer = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) { buffer.set(chunk, at); at += chunk.byteLength; }
  try { await cache?.put(url, new Response(buffer, { headers: { "Content-Type": "application/octet-stream" } })); } catch { /* пълен кеш */ }
  return buffer.buffer;
}

async function load(base, total) {
  let loaded = 0;
  const progress = (bytes) => {
    loaded += bytes;
    self.postMessage({ type: "progress", loaded: Math.min(loaded, total), total });
  };
  const [ort, model, wasm] = await Promise.all([
    import(base + "ort.wasm.min.mjs"),
    download(base, FILES.model, progress),
    download(base, FILES.wasm, progress),
  ]);
  ort.env.wasm.wasmPaths = base;
  ort.env.wasm.wasmBinary = wasm;
  ort.env.wasm.proxy = false;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  return ort;
}

self.onmessage = async ({ data: message }) => {
  if (message.type !== "run") return;
  const { id, width, height, pixels, base, total } = message;
  try {
    loading ??= load(base, total);
    const ort = await loading;
    self.postMessage({ type: "stage", stage: "run" });
    const started = performance.now();
    const area = width * height;
    const input = new Float32Array(3 * area);
    for (let i = 0; i < area; i++)
      for (let c = 0; c < 3; c++) input[c * area + i] = (pixels[i * 4 + c] / 255 - MEAN[c]) / STD[c];
    const output = await session.run({ image: new ort.Tensor("float32", input, [1, 3, height, width]) });
    const logits = output.logits;
    const [, classes, h, w] = logits.dims;
    const values = logits.data;
    const n = w * h;
    const groups = new Uint8Array(GROUPS * n);
    const exp = new Float32Array(classes);
    for (let i = 0; i < n; i++) {
      let max = -Infinity;
      for (let c = 0; c < classes; c++) { const v = values[c * n + i]; if (v > max) max = v; }
      let sum = 0;
      for (let c = 0; c < classes; c++) { const e = Math.exp(values[c * n + i] - max); exp[c] = e; sum += e; }
      for (const c in GROUP_OF) {
        const at = GROUP_OF[c] * n + i;
        groups[at] = Math.min(255, groups[at] + Math.round((exp[c] / sum) * 255));
      }
    }
    self.postMessage({ type: "result", id, w, h, groups, ms: Math.round(performance.now() - started) }, [groups.buffer]);
  } catch (error) {
    loading = null;
    session = null;
    self.postMessage({ type: "error", id, message: String(error?.message ?? error) });
  }
};
