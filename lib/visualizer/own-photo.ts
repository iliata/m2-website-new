/**
 * Качената снимка на посетителя (Фаза 4, решение 3). Всичко е в браузъра: снимката не излиза от устройството.
 *
 * - Подът се намира автоматично: от четириъгълника на четирите точки (сигурно под) се „разлива“ навън по
 *   пиксели с подобен цвят и без рязка граница, само под линията на хоризонта. Не е изкуствен интелект —
 *   затова има четка „добави / махни“ с отмяна.
 * - Светлината по пода: снимката в сиво, силно размазана само по пода (сенките и светлите петна остават,
 *   шарката на стария под изчезва).
 */
import { apply, type Mat3, type Pt } from "./homography";

/** Най-дългата страна на снимката в редактора, px */
export const MAX_SIDE = 1600;
/** Цветовете на маската (данни, не дизайн): бяло = под */
export const MASK_ON = "white";
export const MASK_OFF = "black";

/** Началните точки: трапец в долната половина. Ред: отпред вляво, отпред вдясно, отзад вдясно, отзад вляво. */
export function defaultPoints(w: number, h: number): Pt[] {
  return [
    [w * 0.12, h * 0.93],
    [w * 0.88, h * 0.93],
    [w * 0.7, h * 0.64],
    [w * 0.3, h * 0.64],
  ];
}

/** Правоъгълникът на пода в мм, в реда на точките */
export function rectMm(widthM: number, depthM: number): Pt[] {
  const W = widthM * 1000;
  const D = depthM * 1000;
  return [
    [0, 0],
    [W, 0],
    [W, D],
    [0, D],
  ];
}

function inside(p: Pt, poly: Pt[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Знакът на w в хомографията: по него се познава дали пикселът е под хоризонта */
function wSign(m: Mat3, x: number, y: number) {
  return m[6] * x + m[7] * y + m[8];
}

/**
 * Автоматичната маска на пода. Връща стойности 0..255 в размера на снимката (w × h).
 * pxToMm: обратната хомография (пиксел → мм върху пода).
 */
export function autoFloorMask(img: ImageData, points: Pt[], pxToMm: Mat3): Uint8ClampedArray {
  const { width: W, height: H, data } = img;
  // работим в малък размер, после се увеличава
  const s = Math.min(1, 360 / Math.max(W, H));
  const w = Math.max(8, Math.round(W * s));
  const h = Math.max(8, Math.round(H * s));
  const Y = new Float32Array(w * h);
  const Cb = new Float32Array(w * h);
  const Cr = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // средното на клетката
      const x0 = Math.floor(x / s), x1 = Math.max(x0 + 1, Math.floor((x + 1) / s));
      const y0 = Math.floor(y / s), y1 = Math.max(y0 + 1, Math.floor((y + 1) / s));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < Math.min(H, y1); yy += 2)
        for (let xx = x0; xx < Math.min(W, x1); xx += 2) {
          const i = (yy * W + xx) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
      r /= n || 1; g /= n || 1; b /= n || 1;
      const k = y * w + x;
      Y[k] = 0.299 * r + 0.587 * g + 0.114 * b;
      Cb[k] = (b - Y[k]) * 0.564;
      Cr[k] = (r - Y[k]) * 0.713;
    }

  const quad = points.map(([x, y]) => [x * s, y * s] as Pt);
  const cx = quad.reduce((a, p) => a + p[0], 0) / 4;
  const cy = quad.reduce((a, p) => a + p[1], 0) / 4;
  const floorSign = Math.sign(wSign(pxToMm, cx / s, cy / s)) || 1;

  // цветът на пода: медиана в четириъгълника (мебел или килим вътре не я мести), разсейване от медианата
  const seeds: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (inside([x + 0.5, y + 0.5], quad)) seeds.push(y * w + x);
  const out = new Uint8Array(w * h);
  if (!seeds.length) return upscale(out, w, h, W, H);
  const median = (a: number[]) => {
    const b = [...a].sort((p, q) => p - q);
    return b[b.length >> 1];
  };
  const mY = median(seeds.map((k) => Y[k]));
  const mB = median(seeds.map((k) => Cb[k]));
  const mR = median(seeds.map((k) => Cr[k]));
  const toMean = (a: number) => Math.hypot((Y[a] - mY) * 0.5, Cb[a] - mB, Cr[a] - mR);
  const sd = median(seeds.map(toMean)) * 1.5;
  const T = Math.max(14, sd * 2.6); // колко различен може да е цветът
  // образецът: само пикселите в четириъгълника, които приличат на пода
  const kept = seeds.filter((k) => toMean(k) <= T);
  seeds.splice(0, seeds.length, ...kept);
  const G = Math.max(9, sd * 1.1); // колко рязка граница спира разливането

  const below = (x: number, y: number) => {
    const X = (x + 0.5) / s, Yp = (y + 0.5) / s;
    if (Math.sign(wSign(pxToMm, X, Yp)) !== floorSign) return false;
    // твърде далеч към хоризонта → не е под
    const mm = apply(pxToMm, [X, Yp]);
    return Number.isFinite(mm[0]) && Number.isFinite(mm[1]);
  };
  const dist = (a: number, b: number) => Math.hypot((Y[a] - Y[b]) * 0.5, Cb[a] - Cb[b], Cr[a] - Cr[b]);

  const queue = new Int32Array(w * h);
  let qh = 0, qt = 0;
  for (const k of seeds) {
    out[k] = 1;
    queue[qt++] = k;
  }
  while (qh < qt) {
    const k = queue[qh++];
    const x = k % w, y = (k / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (out[n]) continue;
      if (toMean(n) > T || dist(n, k) > G || !below(nx, ny)) continue;
      out[n] = 1;
      queue[qt++] = n;
    }
  }
  return upscale(close(out, w, h, 2), w, h, W, H);
}

/** Затваряне (разширяване и свиване): запълва дупките от шарката на стария под */
function close(m: Uint8Array, w: number, h: number, r: number) {
  const morph = (src: Uint8Array, grow: boolean) => {
    const dst = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = grow ? 0 : 1;
        for (let dy = -r; dy <= r && v === (grow ? 0 : 1); dy++)
          for (let dx = -r; dx <= r; dx++) {
            const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy));
            const s = src[yy * w + xx];
            if (grow && s) { v = 1; break; }
            if (!grow && !s) { v = 0; break; }
          }
        dst[y * w + x] = v;
      }
    return dst;
  };
  return morph(morph(m, true), false);
}

/** Билинейно увеличаване → меки ръбове */
function upscale(m: Uint8Array, w: number, h: number, W: number, H: number) {
  const out = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++) {
    const fy = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / H - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / W - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
      const v =
        (m[y0 * w + x0] * (1 - tx) + m[y0 * w + x1] * tx) * (1 - ty) + (m[y1 * w + x0] * (1 - tx) + m[y1 * w + x1] * tx) * ty;
      out[y * W + x] = Math.round(Math.min(1, Math.max(0, (v - 0.5) * 2.2 + 0.5)) * 255);
    }
  }
  return out;
}

const toLin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/**
 * Светлината по пода: сива, размазана само по пода (клетки ~1/28 от ширината), после плавно увеличена.
 * Връща малката картинка (RGBA) и колко светъл е подът средно (линейно) — за деленето в шейдъра.
 */
export function lightMap(img: ImageData, mask: Uint8ClampedArray): { data: { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }; albedo: number } {
  const { width: W, height: H, data } = img;
  const cell = Math.max(8, Math.round(Math.max(W, H) / 28));
  const w = Math.ceil(W / cell), h = Math.ceil(H / cell);
  const sum = new Float32Array(w * h), cnt = new Float32Array(w * h);
  let all = 0, allN = 0;
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      const m = mask[y * W + x] / 255;
      if (m < 0.5) continue;
      const i = (y * W + x) * 4;
      const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const k = Math.floor(y / cell) * w + Math.floor(x / cell);
      sum[k] += g;
      cnt[k] += 1;
    }
  const grey = new Float32Array(w * h).fill(-1);
  for (let k = 0; k < w * h; k++) if (cnt[k] > 3) grey[k] = sum[k] / cnt[k];
  // празните клетки (извън пода) взимат от съседите, за да няма тъмен ръб при размазването
  for (let pass = 0; pass < Math.max(w, h); pass++) {
    let changed = false;
    const next = grey.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        if (grey[k] >= 0) continue;
        let s = 0, n = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const v = grey[ny * w + nx];
          if (v >= 0) { s += v; n++; }
        }
        if (n) { next[k] = s / n; changed = true; }
      }
    grey.set(next);
    if (!changed) break;
  }
  // леко размазване 3×3
  const out = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = Math.min(w - 1, Math.max(0, x + dx)), ny = Math.min(h - 1, Math.max(0, y + dy));
          const v = grey[ny * w + nx];
          if (v >= 0) { s += v; n++; }
        }
      const g = n ? s / n : 128;
      const i = (y * w + x) * 4;
      out.data[i] = out.data[i + 1] = out.data[i + 2] = g;
      out.data[i + 3] = 255;
      if (cnt[y * w + x] > 3) { all += toLin(g) * cnt[y * w + x]; allN += cnt[y * w + x]; }
    }
  return { data: out, albedo: allN ? all / allN : 0.2 };
}

/**
 * Долната граница на средната светлина на пода, с която делим в шейдъра (преглед В7). Без нея нощна снимка
 * (albedo ≈ 0,01) дава ×100 усилване и новият под свети като лампа. С нея подът в тъмна стая остава тъмен.
 */
export const MIN_LIGHT_ALBEDO = 0.08;

export const lightDivisor = (albedo: number) => Math.max(albedo, MIN_LIGHT_ALBEDO);

/** Каква част от снимката е под (маска ≥ 50%) */
export function maskCoverage(mask: Uint8ClampedArray): number {
  if (!mask.length) return 0;
  let on = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i] >= 128) on++;
  return on / mask.length;
}

/** Подсказка, когато намереният под е съмнителен: почти няма или е почти целият кадър */
export function maskHint(coverage: number): "small" | "large" | null {
  if (coverage < 0.05) return "small";
  if (coverage > 0.85) return "large";
  return null;
}
