/**
 * Сметките върху снимката за визуализатора: уточняване на маските от модела по ръбовете в снимката,
 * линията между пода и стената, светлината и сенките върху повърхността. Чисти функции (тестове: image-ops.test.ts).
 */
import type { Pt } from "./homography";

export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

export interface RawSegmentation {
  w: number;
  h: number;
  /** по групи, всяка w × h, 0..255: 0 под, 1 стена, 2 врата, 3 прозорец, 4 таван, 5 килим */
  groups: Uint8Array;
}

export interface RoomMasks {
  width: number;
  height: number;
  floor: Uint8ClampedArray;
  wall: Uint8ClampedArray;
  door: Uint8ClampedArray;
  /** мебели и всичко останало, което стои пред пода и стените */
  front: Uint8ClampedArray;
}

const toLin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Размер за работа: най-дългата страна до side */
export function fit(width: number, height: number, side: number): [number, number] {
  const s = Math.min(1, side / Math.max(width, height));
  return [Math.max(8, Math.round(width * s)), Math.max(8, Math.round(height * s))];
}

/** Смалена сива снимка (0..1, sRGB), средно по клетки */
export function grayscale(img: Pixels, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  const { width: W, height: H, data } = img;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * H) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * H) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * W) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * W) / w));
      let s = 0, n = 0;
      const sy = Math.max(1, Math.floor((y1 - y0) / 3)), sx = Math.max(1, Math.floor((x1 - x0) / 3));
      for (let yy = y0; yy < y1; yy += sy)
        for (let xx = x0; xx < x1; xx += sx) {
          const i = (yy * W + xx) * 4;
          s += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          n++;
        }
      out[y * w + x] = s / n / 255;
    }
  }
  return out;
}

/** Билинейно преоразмеряване на карта */
export function resize(src: ArrayLike<number>, sw: number, sh: number, dw: number, dh: number): Float32Array {
  const out = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y++) {
    const fy = Math.min(sh - 1, Math.max(0, ((y + 0.5) * sh) / dh - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < dw; x++) {
      const fx = Math.min(sw - 1, Math.max(0, ((x + 0.5) * sw) / dw - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0;
      out[y * dw + x] = (src[y0 * sw + x0] * (1 - tx) + src[y0 * sw + x1] * tx) * (1 - ty) + (src[y1 * sw + x0] * (1 - tx) + src[y1 * sw + x1] * tx) * ty;
    }
  }
  return out;
}

/** Средно в квадрат със страна 2r + 1 (по ръбовете — колкото има) */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r < 1) return src.slice();
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let sum = 0, n = 0;
    const row = y * w;
    for (let x = 0; x <= Math.min(r, w - 1); x++) { sum += src[row + x]; n++; }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / n;
      const add = x + r + 1, drop = x - r;
      if (add < w) { sum += src[row + add]; n++; }
      if (drop >= 0) { sum -= src[row + drop]; n--; }
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0, n = 0;
    for (let y = 0; y <= Math.min(r, h - 1); y++) { sum += tmp[y * w + x]; n++; }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / n;
      const add = y + r + 1, drop = y - r;
      if (add < h) { sum += tmp[add * w + x]; n++; }
      if (drop >= 0) { sum -= tmp[drop * w + x]; n--; }
    }
  }
  return out;
}

const blur3 = (src: Float32Array, w: number, h: number, r: number) => boxBlur(boxBlur(boxBlur(src, w, h, r), w, h, r), w, h, r);

/** Филтър с водач (He и др.): изглажда p, но пази ръбовете от снимката guide. Всичко е в 0..1. */
export function guidedFilter(guide: Float32Array, p: Float32Array, w: number, h: number, r: number, eps: number): Float32Array {
  const n = w * h;
  const ii = new Float32Array(n), ip = new Float32Array(n);
  for (let i = 0; i < n; i++) { ii[i] = guide[i] * guide[i]; ip[i] = guide[i] * p[i]; }
  const mi = boxBlur(guide, w, h, r), mp = boxBlur(p, w, h, r), mii = boxBlur(ii, w, h, r), mip = boxBlur(ip, w, h, r);
  const a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    a[i] = (mip[i] - mi[i] * mp[i]) / (mii[i] - mi[i] * mi[i] + eps);
    b[i] = mp[i] - a[i] * mi[i];
  }
  const ma = boxBlur(a, w, h, r), mb = boxBlur(b, w, h, r);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = ma[i] * guide[i] + mb[i];
  return out;
}

const WORK = 448;

/**
 * Маските от модела са груби (1/8 от размера). Тук се увеличават и ръбовете им се нагласят по ръбовете в снимката,
 * за да не „прелива“ новият под върху краката на мебелите.
 */
export function refineMasks(raw: RawSegmentation, photo: Pixels, tune: { r: number; eps: number; passes: number; work: number } = { r: 8, eps: 0.0003, passes: 1, work: WORK }): RoomMasks {
  const { width, height } = photo;
  const [w, h] = fit(width, height, tune.work);
  const guide = grayscale(photo, w, h);
  const n = raw.w * raw.h;
  const group = (k: number) => {
    const src = new Float32Array(n);
    for (let i = 0; i < n; i++) src[i] = raw.groups[k * n + i] / 255;
    return resize(src, raw.w, raw.h, w, h);
  };
  const refine = (p: Float32Array) => {
    let q = p;
    for (let i = 0; i < tune.passes; i++) q = guidedFilter(guide, q, w, h, tune.r, tune.eps);
    return q;
  };
  const floor = group(0), wall = group(1), door = group(2), window = group(3), ceiling = group(4);
  const front = new Float32Array(w * h);
  for (let i = 0; i < front.length; i++) front[i] = Math.max(0, 1 - floor[i] - wall[i] - door[i] - window[i] - ceiling[i]);
  const out = (p: Float32Array, lo = 0.3, hi = 0.7) => {
    const big = resize(refine(p), w, h, width, height);
    const res = new Uint8ClampedArray(width * height);
    for (let i = 0; i < res.length; i++) res[i] = Math.round(255 * Math.min(1, Math.max(0, (big[i] - lo) / (hi - lo))));
    return res;
  };
  return { width, height, floor: out(floor), wall: out(wall), door: out(door), front: out(front, 0.25, 0.6) };
}

/** Каква част от снимката покрива маската (≥ 50%) */
export function coverage(mask: ArrayLike<number>): number {
  let on = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i] >= 128) on++;
  return mask.length ? on / mask.length : 0;
}

/** Най-горният ред, в който има достатъчно под (px); undefined, ако няма под */
export function maskTop(mask: ArrayLike<number>, w: number, h: number): number | undefined {
  for (let y = 0; y < h; y++) {
    let on = 0;
    for (let x = 0; x < w; x += 2) if (mask[y * w + x] >= 128) on++;
    if (on * 2 > w * 0.02) return y;
  }
  return undefined;
}

/** Точките, в които подът опира в стена: за всяка колона — подът, над който веднага има стена */
export function floorWallBoundary(floor: ArrayLike<number>, wall: ArrayLike<number>, w: number, h: number, columns = 160): Pt[] {
  const pts: Pt[] = [];
  const step = Math.max(1, Math.floor(w / columns));
  const reach = Math.max(3, Math.round(h * 0.025));
  for (let x = Math.floor(step / 2); x < w; x += step) {
    for (let y = reach; y < h; y++) {
      if (floor[y * w + x] < 128 || floor[(y - 1) * w + x] >= 128) continue;
      // преход „не под → под“: точно над него трябва да е стена, не мебел
      let walls = 0;
      for (let k = 1; k <= reach; k++) if (wall[(y - k) * w + x] >= 128) walls++;
      if (walls >= reach * 0.6) pts.push([x + 0.5, y]);
      break;
    }
  }
  return pts;
}

export interface LightMap {
  width: number;
  height: number;
  /** RGBA, sRGB: 0,5 (линейно) = средната светлина върху повърхността */
  data: Uint8ClampedArray<ArrayBuffer>;
  /** на колко се дели в шейдъра */
  albedo: number;
  /** средната яркост на старата повърхност (линейно, 0..1) */
  mean: number;
}

/** Долната граница на средната светлина, с която делим: в тъмна стая новият под остава тъмен, не свети */
export const MIN_LIGHT = 0.08;
export const LIGHT_ALBEDO = 0.5;

/**
 * Светлината и сенките върху повърхността, взети от самата снимка (в линейно пространство):
 * - плавната светлина (петното от прозореца, по-тъмните ъгли) идва от силно размазаната яркост;
 * - сенките под мебелите идват от слабо размазаната яркост и се пазят изцяло близо до мебелите;
 * - шарката на стария под (фуги, фладер) не трябва да прозира: колкото по-шарен е старият под, толкова по-малко
 *   от дребните разлики се пренасят.
 * tint: цветът на светлината (сива снимка → 1, 1, 1).
 */
export function lightMap(photo: Pixels, mask: ArrayLike<number>, tint: [number, number, number] = [1, 1, 1]): LightMap {
  const { width: W, height: H, data } = photo;
  const [w, h] = fit(W, H, 400);
  const n = w * h;
  const ym = new Float32Array(n), m = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * H) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * H) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * W) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * W) / w));
      let s = 0, c = 0, t = 0;
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) {
          const k = yy * W + xx;
          t++;
          if (mask[k] < 128) continue;
          const i = k * 4;
          s += 0.2126 * toLin(data[i]) + 0.7152 * toLin(data[i + 1]) + 0.0722 * toLin(data[i + 2]);
          c++;
        }
      // клетка, която е само отчасти под, не се брои: ръбът ѝ е смес с мебелта
      const full = c >= t * 0.999;
      ym[y * w + x] = full ? s / c : 0;
      m[y * w + x] = full ? 1 : 0;
    }
  }
  const long = Math.max(w, h);
  const normalized = (r: number) => {
    const a = blur3(ym, w, h, r), b = blur3(m, w, h, r);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = b[i] > 0.02 ? a[i] / b[i] : -1;
    return out;
  };
  const small = normalized(Math.max(1, Math.round(long / 130)));
  const mid = normalized(Math.max(2, Math.round(long / 44)));
  const big = normalized(Math.max(4, Math.round(long / 12)));
  const edge = blur3(m, w, h, Math.max(2, Math.round(long / 30)));
  let total = 0, count = 0;
  for (let i = 0; i < n; i++) if (m[i] && small[i] > 0) { total += ym[i]; count++; }
  const mean = count ? total / count : 0.2;
  // празните места взимат средната: далеч от пода светлината не се ползва
  for (let i = 0; i < n; i++) {
    if (big[i] < 0) big[i] = mean;
    if (mid[i] < 0) mid[i] = big[i];
    if (small[i] < 0) small[i] = mid[i];
  }
  // колко шарен е старият под: дребните спрямо средните разлики, далеч от мебелите
  const diffs: number[] = [];
  for (let i = 0; i < n; i += 3) if (m[i] && edge[i] > 0.97 && mid[i] > 1e-4) diffs.push(Math.abs(small[i] / mid[i] - 1));
  diffs.sort((p, q) => p - q);
  const texture = diffs.length ? diffs[Math.floor(diffs.length * 0.7)] : 0;
  const keep = Math.min(1, Math.max(0.15, 1 - (texture - 0.035) / 0.07));
  const divisor = Math.max(mean, MIN_LIGHT);
  const out = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const base = Math.max(big[i], 1e-4);
    const near = Math.min(1, Math.max(0, (1 - edge[i]) * 2.4));
    // средните разлики (сянка от мебел, ръбът на слънчевото петно) и дребните (сянката точно под крака)
    const medium = mid[i] / base, fine = small[i] / Math.max(mid[i], 1e-4);
    const kMid = Math.max(keep, near * 0.85);
    const kFine = Math.max(keep * keep, near);
    let s = base * (medium < 1 ? medium ** kMid : 1 + (medium - 1) * keep);
    s *= fine < 1 ? fine ** kFine : 1 + (fine - 1) * keep * keep;
    const v = Math.min(1, (s / divisor) * LIGHT_ALBEDO);
    for (let c = 0; c < 3; c++) out[i * 4 + c] = toSrgb(Math.min(1, v * tint[c]));
    out[i * 4 + 3] = 255;
  }
  return { width: w, height: h, data: out, albedo: LIGHT_ALBEDO, mean };
}

/**
 * Цветът на светлината в снимката (жълта лампа, синкав прозорец): от по-светлите пиксели на стените,
 * наполовина към неутралното, за да не се преоцвети продуктът. Без стени → неутрално.
 */
export function lightTint(photo: Pixels, wall: ArrayLike<number> | undefined): [number, number, number] {
  if (!wall) return [1, 1, 1];
  const { width: W, height: H, data } = photo;
  const step = Math.max(1, Math.floor(Math.max(W, H) / 300));
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = 0; y < H; y += step)
    for (let x = 0; x < W; x += step) {
      const k = y * W + x;
      if (wall[k] < 200) continue;
      r += toLin(data[k * 4]); g += toLin(data[k * 4 + 1]); b += toLin(data[k * 4 + 2]);
      n++;
    }
  if (n < 50) return [1, 1, 1];
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / n;
  if (lum < 1e-3) return [1, 1, 1];
  const half = (v: number) => Math.min(1.18, Math.max(0.82, 1 + (v / n / lum - 1) * 0.5));
  return [half(r), half(g), half(b)];
}

/** Права в снимката по основата на стена: y = a + b·x за x от x0 до x1 (px) */
export interface BaseLine {
  x0: number;
  x1: number;
  a: number;
  b: number;
}

/**
 * Правите, по които подът опира в стените: до три, през точките от floorWallBoundary. Маската от модела е вълнообразна,
 * а истинската граница е права; затова правата се нагласява и по най-силния ръб в снимката наоколо (первазът).
 * gray: смалена сива снимка (0..1) с размер gw × gh; W × H е размерът на снимката.
 */
export function baseLines(points: Pt[], gray: Float32Array, gw: number, gh: number, W: number, H: number): BaseLine[] {
  const lines: BaseLine[] = [];
  let free = points.slice();
  let state = 11;
  const random = () => ((state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const tolerance = 0.012 * H;
  const need = Math.max(8, points.length * 0.1);
  const gap = W * 0.035;
  for (let tries = 0; tries < 6 && lines.length < 3 && free.length >= need; tries++) {
    let best: Pt[] = [];
    for (let t = 0; t < 200; t++) {
      const p = free[Math.floor(random() * free.length)], q = free[Math.floor(random() * free.length)];
      if (Math.abs(q[0] - p[0]) < W * 0.04) continue;
      const b = (q[1] - p[1]) / (q[0] - p[0]), a = p[1] - b * p[0];
      const inliers = free.filter(([x, y]) => Math.abs(a + b * x - y) < tolerance);
      if (inliers.length > best.length) best = inliers;
    }
    if (best.length < need) break;
    // само най-дългата непрекъсната част: една права не прескача през друга стена
    best.sort((p, q) => p[0] - q[0]);
    let run: Pt[] = [], current: Pt[] = [];
    for (const p of best) {
      if (current.length && p[0] - current[current.length - 1][0] > gap) current = [];
      current.push(p);
      if (current.length > run.length) run = current;
    }
    const gone = new Set(run);
    free = free.filter((p) => !gone.has(p));
    if (run.length < need) continue;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const [x, y] of run) { sx += x; sy += y; sxx += x * x; sxy += x * y; }
    const n = run.length, det = n * sxx - sx * sx;
    if (Math.abs(det) < 1e-6) continue;
    const b = (n * sxy - sx * sy) / det, a = (sy - b * sx) / n;
    const line = snapToEdge({ x0: run[0][0], x1: run[n - 1][0], a, b }, gray, gw, gh, W, H);
    // почти същата права като вече намерена → една стена
    const twin = lines.find((l) => {
      const x = (Math.max(l.x0, line.x0) + Math.min(l.x1, line.x1)) / 2;
      return Math.abs(l.b - line.b) < 0.05 && Math.abs(l.a + l.b * x - line.a - line.b * x) < tolerance * 2;
    });
    if (twin) {
      if (line.x1 - line.x0 > twin.x1 - twin.x0) { twin.a = line.a; twin.b = line.b; }
      twin.x0 = Math.min(twin.x0, line.x0);
      twin.x1 = Math.max(twin.x1, line.x1);
    } else lines.push(line);
  }
  return lines.sort((p, q) => p.x0 + p.x1 - q.x0 - q.x1);
}

function snapToEdge(line: BaseLine, gray: Float32Array, gw: number, gh: number, W: number, H: number): BaseLine {
  const sx = gw / W, sy = gh / H;
  const x0 = Math.max(1, Math.round(line.x0 * sx)), x1 = Math.min(gw - 2, Math.round(line.x1 * sx));
  if (x1 - x0 < 6) return line;
  // правата в малката снимка: y = a' + b'·x
  const a0 = line.a * sy, b0 = (line.b * sy) / sx;
  const mid = (x0 + x1) / 2;
  let best = -1, bestA = a0, bestB = b0;
  const reach = Math.max(2, Math.round(0.02 * gh));
  for (let tilt = -4; tilt <= 4; tilt++) {
    const b = b0 + (tilt * 0.012 * gh) / Math.max(20, x1 - x0);
    for (let shift = -reach; shift <= reach; shift++) {
      const a = a0 + b0 * mid - b * mid + shift;
      let score = 0;
      for (let x = x0; x <= x1; x++) {
        const y = a + b * x;
        const ya = Math.round(y - 1.5), yb = Math.round(y + 1.5);
        if (ya < 0 || yb >= gh) continue;
        score += Math.abs(gray[yb * gw + x] - gray[ya * gw + x]);
      }
      // лек превес за първоначалната права: при равен резултат не се мести
      score *= 1 - 0.01 * (Math.abs(shift) / reach + Math.abs(tilt) / 4);
      if (score > best) { best = score; bestA = a; bestB = b; }
    }
  }
  return { ...line, a: bestA / sy, b: (bestB * sx) / sy };
}

/**
 * Изправя границата между пода и стената по намерените прави: под правата е под, над нея — стена.
 * Пипат се само пикселите, които и преди са били под или стена (мебелите остават).
 */
export function straighten(masks: RoomMasks, lines: BaseLine[]) {
  const { width: W, height: H, floor, wall } = masks;
  const band = Math.round(0.03 * H);
  for (const { x0, x1, a, b } of lines)
    for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) {
      const yl = a + b * x;
      for (let y = Math.max(0, Math.floor(yl - band)); y <= Math.min(H - 1, Math.ceil(yl + band)); y++) {
        const i = y * W + x;
        const sum = floor[i] + wall[i];
        if (sum < 140) continue;
        const below = Math.min(1, Math.max(0, y + 0.5 - yl + 0.5));
        floor[i] = Math.round(Math.min(255, sum) * below);
        wall[i] = Math.round(Math.min(255, sum) * (1 - below));
      }
    }
}

/**
 * Коя стена е във всеки пиксел, когато стените са няколко: границите са отвесните ръбове между съседните прави.
 * corners: x на ръба при дадено y и точката, в която се събират отвесните линии (от наклона на камерата).
 */
export function wallColumns(lines: BaseLine[], W: number): { x: number; y: number }[] {
  const corners: { x: number; y: number }[] = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    const p = lines[i], q = lines[i + 1];
    let x = Math.abs(p.b - q.b) > 1e-6 ? (q.a - p.a) / (p.b - q.b) : NaN;
    const lo = (p.x0 + p.x1) / 2, hi = (q.x0 + q.x1) / 2;
    if (!(x > lo && x < hi)) x = (Math.min(Math.max(p.x1, lo), hi) + Math.max(Math.min(q.x0, hi), lo)) / 2;
    corners.push({ x: Math.min(W, Math.max(0, x)), y: p.a + p.b * x });
  }
  return corners;
}
