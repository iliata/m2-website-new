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
  /** по групи, всяка w × h, 0..255: 0 под, 1 стена, 2 врата, 3 прозорец, 4 таван, 5 килим, 6 завеса или щора */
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
  /** прозорци, завеси и щори: там не се слага врата или санитария */
  block: Uint8ClampedArray;
  /** покрити дребни предмети по стената: тук светлината се взима от стената наоколо (без следа от предмета) */
  smooth: Uint8ClampedArray;
  /**
   * сиянието на светеща лампа върху стената (RGBA, пълен размер; само ако има такава лампа): гладко кръгово
   * петно около всяка крушка (виж lampGlow), колко светлина добавя лампата спрямо светлината на стената, с цвета на
   * лампата. Към новата стена се добавя като светлина (studio-gl, lit), затова е в цвета на новата стена.
   * Не се пази със стаята: след отваряне на мястото на сиянието остава новата стена със светлината наоколо.
   */
  glow?: Uint8ClampedArray;
}

/**
 * Сиянието: добавената светлина спрямо светлината на стената (0 = няма, 1 = двойно по-светло), до GLOW_SCALE.
 * Записва се като √(стойност ÷ GLOW_SCALE) в 0..255, за да няма стъпала в слабата опашка.
 */
export const GLOW_SCALE = 4;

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

const WORK = 640;

/**
 * Маските от модела са груби (1/8 от размера). Тук се увеличават и ръбовете им се нагласят по ръбовете в снимката,
 * за да не „прелива“ новият под върху краката на мебелите.
 */
export function refineMasks(raw: RawSegmentation, photo: Pixels, tune: { r: number; eps: number; passes: number; work: number } = { r: 4, eps: 0.0004, passes: 1, work: WORK }, grow = false): RoomMasks {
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
  // завесите остават и „отпред“ (закриват продуктите), и в забранените места
  const curtain = raw.groups.length >= 7 * n ? group(6) : new Float32Array(w * h);
  const front = new Float32Array(w * h), block = new Float32Array(w * h);
  for (let i = 0; i < front.length; i++) {
    front[i] = Math.max(0, 1 - floor[i] - wall[i] - door[i] - window[i] - ceiling[i]);
    block[i] = Math.min(1, window[i] + curtain[i]);
  }
  const refined = { floor: refine(floor), wall: refine(wall), door: refine(door), front: refine(front), block: refine(block) };
  if (grow) {
    const rug = raw.groups.length >= 6 * n ? refine(group(5)) : new Float32Array(w * h);
    const more = growFloor(photo, w, h, refined.floor, [refined.wall, refined.door, refine(window), refine(ceiling), rug]);
    if (more) {
      // новото парче под: ръбът му се нагласява по снимката, а „мебелите“ там отстъпват
      refined.floor = guidedFilter(guide, more, w, h, Math.max(2, tune.r >> 1), tune.eps);
      for (let i = 0; i < more.length; i++) if (more[i] > 0.5) refined.front[i] = Math.min(refined.front[i], 1 - refined.floor[i]);
    }
  }
  const out = (q: Float32Array, lo = 0.3, hi = 0.7) => {
    const big = resize(q, w, h, width, height);
    const res = new Uint8ClampedArray(width * height);
    for (let i = 0; i < res.length; i++) res[i] = Math.round(255 * Math.min(1, Math.max(0, (big[i] - lo) / (hi - lo))));
    return res;
  };
  return { width, height, floor: out(refined.floor), wall: out(refined.wall), door: out(refined.door), front: out(refined.front, 0.25, 0.6), block: out(refined.block), smooth: new Uint8ClampedArray(width * height) };
}

/** Най-слабата вероятност за под от модела, при която пиксел със същия цвят като сигурния под още се брои за под */
export const FLOOR_HINT = 0.12;

/**
 * Моделът често е сигурен само за част от пода (тъмен под до тъмен диван, сянка под мебел), а за останалото дава
 * малка вероятност. Тук сигурният под (≥ 50 %) се „разлива“ в съседните места, за които моделът допуска под
 * (≥ FLOOR_HINT), цветът е като на сигурния под и не са стена, врата, прозорец или таван. Килим или мебел с друг
 * цвят спират разливането. Връща новата вероятност за под (w × h, 0..1) или null, ако няма какво да се добави.
 */
export function growFloor(photo: Pixels, w: number, h: number, floor: Float32Array, others: Float32Array[]): Float32Array | null {
  const n = w * h;
  const { width: W, height: H, data } = photo;
  const Y = new Float32Array(n), Cb = new Float32Array(n), Cr = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * H) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * H) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * W) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * W) / w));
      let r = 0, g = 0, b = 0, c = 0;
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * W + xx) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; c++;
        }
      const k = y * w + x, lum = (0.299 * r + 0.587 * g + 0.114 * b) / c;
      Y[k] = lum;
      Cb[k] = (b / c - lum) * 0.564;
      Cr[k] = (r / c - lum) * 0.713;
    }
  }
  // дребната шарка (фладер, фуги) не бива да спира разливането: цветът се гледа леко размазан
  const sy = boxBlur(Y, w, h, 1), sb = boxBlur(Cb, w, h, 1), sr = boxBlur(Cr, w, h, 1);
  const seeds: number[] = [];
  for (let i = 0; i < n; i++) if (floor[i] >= 0.5) seeds.push(i);
  if (seeds.length < n * 0.002) return null;
  const pick = (values: Float32Array, part: number) => {
    const step = Math.max(1, Math.floor(seeds.length / 4000));
    const sample: number[] = [];
    for (let i = 0; i < seeds.length; i += step) sample.push(values[seeds[i]]);
    sample.sort((p, q) => p - q);
    return sample[Math.min(sample.length - 1, Math.floor(sample.length * part))];
  };
  // границите на цвета на сигурния под: от 3-тия до 97-ия процент, с малко въздух
  const range = (values: Float32Array, air: number): [number, number] => {
    const lo = pick(values, 0.03), hi = pick(values, 0.97), pad = Math.max(air, (hi - lo) * 0.25);
    return [lo - pad, hi + pad];
  };
  const [y0, y1] = range(sy, 10), [b0, b1] = range(sb, 4), [r0, r1] = range(sr, 4);
  const can = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (floor[i] >= 0.5) { can[i] = 2; continue; }
    if (floor[i] < FLOOR_HINT) continue;
    let other = 0;
    for (const o of others) if (o[i] > other) other = o[i];
    if (other >= 0.25) continue;
    if (sy[i] < y0 || sy[i] > y1 || sb[i] < b0 || sb[i] > b1 || sr[i] < r0 || sr[i] > r1) continue;
    can[i] = 1;
  }
  const queue = Int32Array.from(seeds);
  const next = new Int32Array(n);
  let head = 0, tail = 0, added = 0;
  const visit = (i: number) => {
    if (can[i] !== 1) return;
    can[i] = 2;
    next[tail++] = i;
    added++;
  };
  for (const i of queue) {
    const x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < n - w) visit(i + w);
  }
  while (head < tail) {
    const i = next[head++], x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < n - w) visit(i + w);
  }
  if (added < n * 0.001) return null;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = can[i] === 2 ? Math.max(floor[i], 0.9) : floor[i];
  return out;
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
/** От колко пъти средната яркост на пода нагоре светлото се брои за отражение (lightMap, spec) */
export const SPEC_FROM = 1.5;
/**
 * Стените на своя снимка: средната яркост на старата стена под тази граница значи тъмна снимка (вечер, коридор),
 * а не тъмна стена. Тогава новата стена (и вратата, санитарията пред нея) остава толкова тъмна, колкото е снимката,
 * вместо да се „изсветлява“ до средното.
 */
export const WALL_MIN_LIGHT = 0.3;

/**
 * Светлината и сенките върху повърхността, взети от самата снимка (в линейно пространство):
 * - плавната светлина (петното от прозореца, по-тъмните ъгли) идва от силно размазаната яркост;
 * - сенките под мебелите идват от слабо размазаната яркост и се пазят изцяло близо до мебелите;
 * - шарката на стария под (фуги, фладер) не трябва да прозира: колкото по-шарен е старият под, толкова по-малко
 *   от дребните разлики се пренасят.
 * tint: цветът на светлината (сива снимка → 1, 1, 1). skip: места, чиято яркост не се брои (покрити предмети).
 */
export function lightMap(photo: Pixels, mask: ArrayLike<number>, tint: [number, number, number] = [1, 1, 1], skip?: ArrayLike<number>, opts: { edges?: boolean; colour?: boolean; minLight?: number; glow?: ArrayLike<number>; spec?: boolean } = {}): LightMap {
  const { width: W, height: H, data } = photo;
  const [w, h] = fit(W, H, 400);
  const n = w * h;
  const ym = new Float32Array(n), m = new Float32Array(n);
  const cr = new Float32Array(n), cg = new Float32Array(n), cb = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * H) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * H) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * W) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * W) / w));
      let s = 0, c = 0, t = 0, r = 0, g = 0, b = 0;
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) {
          const k = yy * W + xx;
          t++;
          if (mask[k] < 128 || (skip && skip[k] >= 128)) continue;
          const i = k * 4;
          let lr = toLin(data[i]), lg = toLin(data[i + 1]), lb = toLin(data[i + 2]);
          if (opts.glow) {
            // сиянието на лампата се рисува отделно (lampGlow): тук се маха, за да не се събере два пъти
            const un = (v: number) => 1 + (v / 255) ** 2 * GLOW_SCALE;
            lr /= un(opts.glow[i]); lg /= un(opts.glow[i + 1]); lb /= un(opts.glow[i + 2]);
          }
          s += 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
          r += lr; g += lg; b += lb;
          c++;
        }
      // клетка, която е само отчасти под, не се брои: ръбът ѝ е смес с мебелта
      const full = c >= t * 0.999;
      ym[y * w + x] = full ? s / c : 0;
      m[y * w + x] = full ? 1 : 0;
      if (full) { cr[y * w + x] = r / c; cg[y * w + x] = g / c; cb[y * w + x] = b / c; }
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
  const hole = opts.edges ? new Uint8Array(n) : null;
  for (let i = 0; i < n; i++) {
    if (big[i] < 0) big[i] = mean;
    if (mid[i] < 0) mid[i] = big[i];
    if (small[i] < 0) {
      small[i] = mid[i];
      if (hole) hole[i] = 1;
    }
  }
  if (hole) {
    // стени: дупките (покрити предмети, мястото на лампата) се запълват плавно от ръба им навътре, без стъпала
    for (let it = 0; it < 300; it++)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!hole[i]) continue;
          small[i] = (small[x > 0 ? i - 1 : i] + small[x < w - 1 ? i + 1 : i] + small[y > 0 ? i - w : i] + small[y < h - 1 ? i + w : i]) / 4;
        }
  }
  if (opts.edges) {
    // стени: плавната светлина се смята с филтър, който пази ясните граници между светло и тъмно (ръбът на ниша,
    // вътрешността на тъмен коридор), за да не прелива тъмното като петно върху съседната светла стена
    const eps = (0.1 * Math.max(mean, MIN_LIGHT)) ** 2;
    const gBig = guidedFilter(small, small, w, h, Math.max(4, Math.round(long / 12)), eps);
    const gMid = guidedFilter(small, small, w, h, Math.max(2, Math.round(long / 44)), eps);
    for (let i = 0; i < n; i++) {
      big[i] = Math.max(1e-4, gBig[i]);
      mid[i] = Math.max(1e-4, gMid[i]);
    }
  }
  // цветът на местната светлина: само там, където е по-светло от околното (сиянието на лампа, петно от прозореца),
  // спрямо средния цвят на повърхността; другаде светлината е с общия цвят tint
  let colour: Float32Array | null = null;
  if (opts.colour) {
    colour = new Float32Array(n * 3);
    const rad = Math.max(1, Math.round(long / 130));
    const r = blur3(cr, w, h, rad), g = blur3(cg, w, h, rad), b = blur3(cb, w, h, rad);
    const mm = blur3(m, w, h, rad);
    let ar = 0, ag = 0, ab = 0, as = 0;
    for (let i = 0; i < n; i++) if (m[i]) { ar += cr[i]; ag += cg[i]; ab += cb[i]; as += ym[i]; }
    const avg = as > 0 ? [ar / as, ag / as, ab / as] : [1, 1, 1];
    for (let i = 0; i < n; i++) {
      const lum = 0.2126 * r[i] + 0.7152 * g[i] + 0.0722 * b[i];
      const bright = Math.min(1, Math.max(0, (small[i] / Math.max(big[i], 1e-4) - 1.08) / 0.3));
      const ok = mm[i] > 0.2 && lum > 1e-4 && bright > 0;
      for (const [c, v] of [[0, r[i]], [1, g[i]], [2, b[i]]] as const) {
        const ratio = ok ? Math.min(1.6, Math.max(0.6, v / lum / avg[c])) : 1;
        colour[i * 3 + c] = 1 + (ratio - 1) * bright;
      }
    }
  }
  // колко шарен е старият под: дребните спрямо средните разлики, далеч от мебелите
  const diffs: number[] = [];
  for (let i = 0; i < n; i += 3) if (m[i] && edge[i] > 0.97 && mid[i] > 1e-4) diffs.push(Math.abs(small[i] / mid[i] - 1));
  diffs.sort((p, q) => p - q);
  const texture = diffs.length ? diffs[Math.floor(diffs.length * 0.7)] : 0;
  const keep = Math.min(1, Math.max(0.15, 1 - (texture - 0.035) / 0.07));
  const divisor = Math.max(mean, opts.minLight ?? MIN_LIGHT);
  const out = new Uint8ClampedArray(n * 4);
  // отраженията (прозорец или лампа върху гладък под): много по-светло от средното И по-безцветно от самия под.
  // Слънчево петно върху матов под пази цвета на пода и не се брои за отражение: то идва от картата на светлината.
  let shine: Float32Array | null = null;
  if (opts.spec) {
    let ar = 0, ag = 0, ab = 0;
    for (let i = 0; i < n; i++) if (m[i]) { ar += cr[i]; ag += cg[i]; ab += cb[i]; }
    const sat = (r: number, g: number, b: number) => { const hi = Math.max(r, g, b); return hi > 1e-4 ? (hi - Math.min(r, g, b)) / hi : 0; };
    const floorSat = sat(ar, ag, ab);
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!m[i]) continue;
      const excess = ym[i] - SPEC_FROM * Math.max(mean, MIN_LIGHT);
      if (excess <= 0) continue;
      // сив или бял под: по цвета не личи, брои се наполовина
      const pale = floorSat > 0.12 ? Math.min(1, Math.max(0, 1 - sat(cr[i], cg[i], cb[i]) / floorSat) * 1.6) : 0.5;
      raw[i] = Math.min(1, excess) * pale;
    }
    shine = blur3(raw, w, h, 1);
  }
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
    for (let c = 0; c < 3; c++) out[i * 4 + c] = toSrgb(Math.min(1, v * tint[c] * (colour ? colour[i * 3 + c] : 1)));
    // в прозрачността: 255 = няма отражение; шейдърът го връща с (1 − a)²
    out[i * 4 + 3] = shine ? Math.round(255 - 255 * Math.sqrt(Math.min(1, shine[i]))) : 255;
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

/**
 * Дребните предмети по стената (лампи, ключове, картини, часовници). Моделът ги хваща грубо, затова по краищата им
 * новата облицовка се смесваше със стария цвят и оставаше петно. Тук около всеки такъв предмет се намира цветът на
 * чистата стена и пиксел по пиксел, в пълния размер на снимката, се решава кое е предмет и кое е стена: предметът
 * остава остър отпред, а стената около него се покрива изцяло. Предметът не влиза в „мебелите“ (front): врата или
 * санитария, сложена на същото място, го закрива.
 * Хващат се два вида: дупки в стената от модела и дребни петна с друг цвят, които моделът е взел за стена.
 * Слабо различим предмет, който моделът е взел за стена (бял ключ на светла стена), се покрива изцяло.
 * Връща правоъгълниците на намерените предмети (px), за проверките.
 */
export interface WallObject { x0: number; y0: number; x1: number; y1: number; /** покрит изцяло, без следа */ erased: boolean }

export function wallObjects(masks: RoomMasks, photo: Pixels): WallObject[] {
  const { width: W, height: H, wall, front, floor, door, block, smooth } = masks;
  const data = photo.data;
  const [w, h] = fit(W, H, 400);
  const n = w * h;
  const wallS = new Float32Array(n), other = new Float32Array(n), rgb = new Float32Array(n * 3);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * H) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * H) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * W) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * W) / w));
      let sw = 0, so = 0, r = 0, g = 0, b = 0, c = 0;
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) {
          const k = yy * W + xx;
          sw += wall[k];
          so += Math.max(floor[k], door[k], block[k]);
          r += data[k * 4]; g += data[k * 4 + 1]; b += data[k * 4 + 2];
          c++;
        }
      const i = y * w + x;
      wallS[i] = sw / c / 255;
      other[i] = so / c / 255;
      rgb[i * 3] = r / c; rgb[i * 3 + 1] = g / c; rgb[i * 3 + 2] = b / c;
    }
  }
  // дребни петна с друг цвят вътре в стената (ключ, домофон, малка картина, които моделът е взел за стена):
  // разликата със силно размазаната стена наоколо; сенките са плавни или големи и не минават
  const radius = Math.max(4, Math.round(Math.max(w, h) / 16));
  const solid = new Float32Array(n);
  for (let i = 0; i < n; i++) solid[i] = wallS[i] >= 0.9 ? 1 : 0;
  const weight = boxBlur(boxBlur(solid, w, h, radius), w, h, radius);
  const around = new Float32Array(n * 3);
  for (let c = 0; c < 3; c++) {
    const v = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = solid[i] ? rgb[i * 3 + c] : 0;
    const bv = boxBlur(boxBlur(v, w, h, radius), w, h, radius);
    for (let i = 0; i < n; i++) around[i * 3 + c] = weight[i] > 0.05 ? bv[i] / weight[i] : -1;
  }
  const hole = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (wallS[i] < 0.5) hole[i] = 1;
    else if (around[i * 3] >= 0) {
      if (apart(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], around[i * 3], around[i * 3 + 1], around[i * 3 + 2]) > ODD_COLOUR) hole[i] = 2;
    }
  }
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  const found: WallObject[] = [];
  const limit = n * 0.06;
  let field: Float32Array | undefined;
  for (let start = 0; start < n; start++) {
    if (!hole[start] || seen[start]) continue;
    let top = 0, area = 0, edge = false, others = 0, odd = 0, hotCell = false;
    let bx0 = w, bx1 = -1, by0 = h, by1 = -1;
    const cells: number[] = [];
    stack[top++] = start;
    seen[start] = 1;
    while (top) {
      const i = stack[--top];
      const x = i % w, y = (i - x) / w;
      area++;
      if (cells.length <= limit) cells.push(i);
      others += other[i];
      if (hole[i] === 2) odd++;
      // почти бяла топла точка: крушката на светеща лампа
      if (0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2] >= GLOW_CELL && rgb[i * 3] >= rgb[i * 3 + 2] + 10) hotCell = true;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      if (x < bx0) bx0 = x;
      if (x > bx1) bx1 = x;
      if (y < by0) by0 = y;
      if (y > by1) by1 = y;
      for (const j of [i - 1, i + 1, i - w, i + w]) {
        if (j < 0 || j >= n || seen[j] || !hole[j]) continue;
        if ((j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue;
        seen[j] = 1;
        stack[top++] = j;
      }
    }
    // само отделни предмети, изцяло заобиколени от стена; прозорци, врати и под не са „предмети“.
    // Светеща лампа може да опира в ръба на снимката (аплик под тавана): сиянието ѝ иначе остава в стария цвят.
    if ((edge && !hotCell) || area > limit || others > area * 0.35) continue;
    const byColour = odd === area;
    // петно само по цвят: трябва да е дребно и сбито (дълга ивица е сянка, не предмет)
    const long = Math.max(bx1 - bx0, by1 - by0) + 1, short = Math.min(bx1 - bx0, by1 - by0) + 1;
    if (byColour && (area > n * 0.004 || long > Math.max(w, h) * 0.09 || (long > 10 && long > short * 4))) continue;

    // чистата стена в пръстена около клетките: равнина за всеки цвят (стената може да е по-светла от едната страна)
    const measure = (list: number[], reach: number) => {
      let x0 = w, x1 = -1, y0 = h, y1 = -1;
      for (const i of list) {
        const x = i % w, y = (i - x) / w;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      const rx0 = Math.max(0, x0 - reach - 4), rx1 = Math.min(w - 1, x1 + reach + 4), ry0 = Math.max(0, y0 - reach - 4), ry1 = Math.min(h - 1, y1 + reach + 4);
      const rw = rx1 - rx0 + 1;
      const near = new Uint8Array(rw * (ry1 - ry0 + 1));
      for (const i of list) {
        const x = i % w, y = (i - x) / w;
        for (let yy = Math.max(ry0, y - reach); yy <= Math.min(ry1, y + reach); yy++)
          for (let xx = Math.max(rx0, x - reach); xx <= Math.min(rx1, x + reach); xx++) near[(yy - ry0) * rw + xx - rx0] = 1;
      }
      const ring: number[] = [];
      let around = 0, solidRing = 0;
      for (let y = ry0; y <= ry1; y++)
        for (let x = rx0; x <= rx1; x++) {
          const i = y * w + x;
          if (near[(y - ry0) * rw + x - rx0]) continue;
          around++;
          if (wallS[i] >= 0.9) solidRing++;
          if (!hole[i] && wallS[i] >= 0.9) ring.push(i);
        }
      if (ring.length < 8) return null;
      const med = [0, 1, 2].map((c) => {
        const v = ring.map((i) => rgb[i * 3 + c]).sort((p, q) => p - q);
        return v[v.length >> 1];
      });
      const far = (i: number) => Math.max(Math.abs(rgb[i * 3] - med[0]), Math.abs(rgb[i * 3 + 1] - med[1]), Math.abs(rgb[i * 3 + 2] - med[2]));
      const dist = ring.map(far).sort((p, q) => p - q);
      const spread = dist[dist.length >> 1];
      const clean = ring.filter((i) => far(i) <= spread * 3 + 6);
      const plane = [0, 1, 2].map((c) => {
        // c(x, y) = mv + px·(x − mx) + py·(y − my), по най-малките квадрати
        let mx = 0, my = 0, mv = 0;
        for (const i of clean) { mx += i % w; my += Math.floor(i / w); mv += rgb[i * 3 + c]; }
        mx /= clean.length; my /= clean.length; mv /= clean.length;
        let sxx = 0, sxy = 0, syy = 0, sxv = 0, syv = 0;
        for (const i of clean) {
          const dx = (i % w) - mx, dy = Math.floor(i / w) - my, dv = rgb[i * 3 + c] - mv;
          sxx += dx * dx; sxy += dx * dy; syy += dy * dy; sxv += dx * dv; syv += dy * dv;
        }
        const det = sxx * syy - sxy * sxy;
        const flat = clean.length < 16 || det < 1e-3 * (sxx + syy + 1) ** 2;
        return { mx, my, mv, px: flat ? 0 : (sxv * syy - syv * sxy) / det, py: flat ? 0 : (syv * sxx - sxv * sxy) / det };
      });
      const at = (c: number, x: number, y: number) => plane[c].mv + plane[c].px * (x - plane[c].mx) + plane[c].py * (y - plane[c].my);
      const off = (r: number, g: number, b: number, x: number, y: number) => apart(r, g, b, at(0, x, y), at(1, x, y), at(2, x, y));
      const cell = (i: number) => off(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], i % w, Math.floor(i / w));
      const resid = clean.map(cell).sort((p, q) => p - q);
      const t0 = Math.max(12, resid[Math.floor(resid.length * 0.9)] * 2.5);
      const lumAt = (x: number, y: number) => 0.299 * at(0, x, y) + 0.587 * at(1, x, y) + 0.114 * at(2, x, y);
      return { rx0, rx1, ry0, ry1, rw, near, off, cell, lumAt, at, t0, pure: solidRing / Math.max(1, around), even: clean.length / ring.length };
    };
    const first = measure(cells, Math.min(8, Math.max(2, Math.round(0.5 * Math.sqrt(area)))));
    // наоколо трябва да е една и съща чиста стена (не ъгъл между две стени, не ръб на завеса)
    if (!first || first.pure < (byColour ? 0.8 : hotCell ? 0.5 : 0.7) || first.even < (hotCell ? 0.7 : 0.85)) continue;
    // предметът може да е по-голям, отколкото го е видял моделът (рамената на лампа, целият ключ): расте по цвят
    const grown = new Set(cells);
    let rim = cells, touching = 0;
    const most = byColour ? area * 2.5 + 12 : area * 4 + 40;
    for (let round = 0; round < 14 && rim.length && grown.size <= most; round++) {
      const next: number[] = [];
      for (const i of rim) {
        const x = i % w;
        for (const j of [i - 1, i + 1, i - w, i + w]) {
          if (j < 0 || j >= n || grown.has(j) || (j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue;
          if (wallS[j] < 0.5) { touching++; continue; }
          if (first.cell(j) > first.t0 + 6) { grown.add(j); next.push(j); }
        }
      }
      rim = next;
    }
    // расте без край (сянка, преливане) или опира в друго, което не е стена (завеса, мебел) → не е отделен предмет
    if (byColour && (grown.size > most || touching > 0)) continue;
    const all = grown.size > most ? cells : [...grown];
    // у светеща лампа сиянието е по-широко от самата лампа: пръстенът е по-далеч
    const fit2 = measure(all, hotCell ? 6 : 2) ?? first;
    const strong = all.filter((i) => fit2.cell(i) > 40).length / all.length;
    // слабо различим предмет, който моделът е видял: остава както го е очертал моделът (освен светеща лампа)
    if (!byColour && !hotCell && strong < 0.25) continue;
    // слабо различим предмет, който моделът е взел за стена (бял ключ на светла стена): покрива се изцяло и
    // светлината на това място се взима от стената наоколо, за да не остане следа
    const erase = byColour && strong < 0.25;
    const { rx0, rx1, ry0, ry1, rw, near, off, lumAt, at, t0 } = fit2;
    const t1 = t0 + 14;
    const X0 = Math.floor((rx0 * W) / w), X1 = Math.min(W, Math.ceil(((rx1 + 1) * W) / w));
    const Y0 = Math.floor((ry0 * H) / h), Y1 = Math.min(H, Math.ceil(((ry1 + 1) * H) / h));
    // светеща лампа: в нея има почти бели топли точки (крушката). Сиянието около лампата не е предмет, а
    // светлина върху стената: става стена, а светлината и цветът му минават в картата на светлината (lightMap).
    // Самата лампа (каквото моделът е видял уверено: абажур, стъкло, рамо) остава.
    // (стената наоколо може да е светла от самото сияние: прагът не стига над 240, иначе крушката не би се хванала)
    const core = Math.max(GLOW_CORE, Math.min(240, lumAt((rx0 + rx1) / 2, (ry0 + ry1) / 2) * 1.8));
    let hot = 0;
    for (let Y = Y0; Y < Y1; Y++)
      for (let X = X0; X < X1; X++) {
        const i = (Y * W + X) * 4;
        if (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] >= core && data[i] >= data[i + 2] + 8) hot++;
      }
    const lamp = !byColour && hot >= Math.max(4, (X1 - X0) * (Y1 - Y0) * 0.002);
    let kept = 0;
    for (let Y = Y0; Y < Y1; Y++) {
      const fy = ((Y + 0.5) * h) / H - 0.5, cy = Math.min(ry1, Math.max(ry0, Math.floor(((Y + 0.5) * h) / H)));
      for (let X = X0; X < X1; X++) {
        const cx = Math.min(rx1, Math.max(rx0, Math.floor(((X + 0.5) * w) / W)));
        if (!near[(cy - ry0) * rw + cx - rx0]) continue;
        const k = Y * W + X;
        front[k] = 0;
        if (lamp) {
          // светеща лампа: каквото не е по-тъмно от стената (сиянието и стъклото, през което прозира стената), става нова стена,
          // умножена по това колко по-светло и с какъв цвят е било; крушката и тъмните части (рамото) остават
          const i = k * 4, fx = ((X + 0.5) * w) / W - 0.5;
          const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (l >= core) { kept++; wall[k] = 0; continue; }
          // всичко, което не е по-тъмно от стената (сиянието, стъклото, през което прозира стената), става нова стена;
          // самото сияние се рисува наново гладко (lampGlow). Към крушката преходът е мек.
          if (l > lumAt(fx, fy) * 0.8) {
            wall[k] = Math.round(255 * Math.min(1, (core - l) / (core * 0.1)));
            smooth[k] = 255;
            if (wall[k] < 128) kept++;
            continue;
          }
        }
        // вътрешността на предмет, който моделът е видял уверено, остава цяла (картина с цветове като стената)
        if (!byColour && wall[k] < 40) { kept++; continue; }
        if (erase) {
          wall[k] = 255;
          smooth[k] = 255;
          kept++;
          continue;
        }
        const d = off(data[k * 4], data[k * 4 + 1], data[k * 4 + 2], ((X + 0.5) * w) / W - 0.5, fy);
        const a = Math.min(1, Math.max(0, (d - t0) / (t1 - t0)));
        const s = a * a * (3 - 2 * a);
        wall[k] = Math.round(255 * (1 - s));
        if (s > 0.5) kept++;
      }
    }
    if (lamp) {
      field ??= new Float32Array(W * H * 3);
      lampGlow(photo, masks, { X0, X1, Y0, Y1, core, lumAt, at, toCell: (X, Y) => [((X + 0.5) * w) / W - 0.5, ((Y + 0.5) * h) / H - 0.5] }, field);
    }
    if (kept) found.push({ x0: X0, y0: Y0, x1: X1, y1: Y1, erased: erase });
  }
  if (field) {
    const g = new Uint8ClampedArray(W * H * 4);
    for (let k = 0; k < W * H; k++) {
      for (let c = 0; c < 3; c++) g[k * 4 + c] = Math.round(255 * Math.sqrt(Math.min(1, field[k * 3 + c] / GLOW_SCALE)));
      g[k * 4 + 3] = 255;
    }
    masks.glow = g;
  }
  return found;
}

interface LampArea {
  X0: number; X1: number; Y0: number; Y1: number;
  /** яркостта (0..255), над която точката е самата крушка */
  core: number;
  /** яркостта и цветът (0..255) на чистата стена без лампата, в координатите на смалената снимка */
  lumAt: (x: number, y: number) => number;
  at: (c: number, x: number, y: number) => number;
  toCell: (X: number, Y: number) => [number, number];
}

/**
 * Сиянието на светеща лампа като гладко кръгово петно около всяка крушка: g(r) = A ÷ (1 + (r/R)²), меко сведено до
 * нула към 3,5 R. Силата A, ширината R и цветът се мерят от снимката: медианата на пръстени около крушката (затова
 * шарката на старата стена, стъклото и шумът не правят петна). Старото сияние се маха и от картата на светлината
 * (smooth), иначе би се събрало с новото. field: добавената светлина за всеки пиксел и канал (събира се).
 */
function lampGlow(photo: Pixels, masks: RoomMasks, area: LampArea, field: Float32Array) {
  const { width: W, height: H, data } = photo;
  const { X0, X1, Y0, Y1, core, lumAt, at, toCell } = area;
  const lin = (k: number) => 0.2126 * toLin(data[k * 4]) + 0.7152 * toLin(data[k * 4 + 1]) + 0.0722 * toLin(data[k * 4 + 2]);
  // крушките: свързани групи от почти бели топли точки
  const bw = X1 - X0, bh = Y1 - Y0;
  const hot = new Uint8Array(bw * bh);
  for (let Y = Y0; Y < Y1; Y++)
    for (let X = X0; X < X1; X++) {
      const i = (Y * W + X) * 4;
      if (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] >= core && data[i] >= data[i + 2] + 8) hot[(Y - Y0) * bw + X - X0] = 1;
    }
  const bulbs: { x: number; y: number; r: number }[] = [];
  const stack: number[] = [];
  for (let s = 0; s < hot.length; s++) {
    if (hot[s] !== 1) continue;
    hot[s] = 2;
    stack.push(s);
    let count = 0, sx = 0, sy = 0;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % bw, y = (i - x) / bw;
      count++; sx += x; sy += y;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
        const j = ny * bw + nx;
        if (hot[j] === 1) { hot[j] = 2; stack.push(j); }
      }
    }
    if (count >= 4) bulbs.push({ x: X0 + sx / count + 0.5, y: Y0 + sy / count + 0.5, r: Math.max(2, Math.sqrt(count / Math.PI)) });
  }
  // преекспонирани петна до крушката не са отделни крушки: остава най-голямата в съседство
  bulbs.sort((p, q) => q.r - p.r);
  for (let i = bulbs.length - 1; i > 0; i--)
    if (bulbs.slice(0, i).some((b) => Math.hypot(b.x - bulbs[i].x, b.y - bulbs[i].y) < 5 * b.r)) bulbs.splice(i, 1);
  const reachMax = 0.12 * Math.max(W, H);
  for (const bulb of bulbs) {
    // пръстени около крушката: медианата на (стената тук ÷ стената без лампата − 1) и средният цвят на добавката
    const rings: { r: number; m: number }[] = [];
    const tone = [0, 0, 0];
    let toneW = 0;
    for (let r = bulb.r * 1.6; r <= Math.min(reachMax, bulb.r * 14); r += Math.max(1, bulb.r * 0.5)) {
      const values: number[] = [];
      const steps = Math.max(24, Math.round(2 * Math.PI * r / 2));
      for (let a = 0; a < steps; a++) {
        const X = Math.round(bulb.x + r * Math.cos((2 * Math.PI * a) / steps)), Y = Math.round(bulb.y + r * Math.sin((2 * Math.PI * a) / steps));
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const k = Y * W + X;
        if (masks.wall[k] < 128 || masks.front[k] >= 128) continue;
        const [cx, cy] = toCell(X, Y);
        const wl = Math.max(1e-4, toLin(Math.max(1, lumAt(cx, cy))));
        const v = lin(k) / wl - 1;
        if (v < -0.2) continue;
        values.push(v);
        if (v > 0.15) {
          for (let c = 0; c < 3; c++) tone[c] += (toLin(data[k * 4 + c]) / Math.max(1e-4, toLin(Math.max(1, at(c, cx, cy))))) * v;
          toneW += v * (1 + v);
        }
      }
      if (values.length < 8) continue;
      values.sort((p, q) => p - q);
      rings.push({ r, m: Math.max(0, values[values.length >> 1]) });
    }
    if (rings.length < 3) continue;
    // най-доброто A ÷ (1 + (r/R)²) по най-малките квадрати
    let best = { a: 0, R: bulb.r * 3, err: Infinity };
    for (let R = bulb.r * 1.5; R <= bulb.r * 10; R += bulb.r * 0.5) {
      let fm = 0, ff = 0;
      for (const { r, m } of rings) { const f = 1 / (1 + (r / R) ** 2); fm += f * m; ff += f * f; }
      const a = fm / ff;
      let err = 0;
      for (const { r, m } of rings) err += (m - a / (1 + (r / R) ** 2)) ** 2;
      if (err < best.err) best = { a, R, err };
    }
    const A = Math.min(3, best.a), R = best.R;
    if (A < 0.08) continue;
    // цветът на лампата спрямо стената, сведен до яркост 1 (топла светлина → повече червено)
    const t = toneW > 0 ? tone.map((v) => v / toneW) : [1, 1, 1];
    const tl = 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2] || 1;
    const tint = t.map((v) => Math.min(1.35, Math.max(0.75, v / tl)));
    const reach = Math.min(reachMax, 3.5 * R);
    const x0 = Math.max(0, Math.floor(bulb.x - reach)), x1 = Math.min(W, Math.ceil(bulb.x + reach));
    const y0 = Math.max(0, Math.floor(bulb.y - reach)), y1 = Math.min(H, Math.ceil(bulb.y + reach));
    for (let Y = y0; Y < y1; Y++)
      for (let X = x0; X < x1; X++) {
        const d = Math.hypot(X + 0.5 - bulb.x, Y + 0.5 - bulb.y) / reach;
        if (d >= 1) continue;
        const e = Math.min(1, Math.max(0, (d - 0.55) / 0.45));
        const g = (A / (1 + ((d * reach) / R) ** 2)) * (1 - e * e * (3 - 2 * e));
        const k = Y * W + X;
        for (let c = 0; c < 3; c++) field[k * 3 + c] += g * tint[c];
        // старото сияние не бива да остане и в картата на светлината
        if (g > 0.03 && masks.wall[k] >= 128) masks.smooth[k] = 255;
      }
  }
  lampShade(photo, masks, area, bulbs, field);
}

/**
 * Стъкленият абажур около крушката е предмет пред стената, но полупрозрачен: през него прозира старата стена.
 * Не се изтрива (така лампата губи стъклото си), а остава отпред с частична прозрачност α: новата стена се смесва
 * със снимката в съотношение (1 − α) : α (маската на стената става 255·(1 − α)).
 *
 * Къде е абажурът: от всяка крушка навън по 96 лъча. Стъклото има ясна дребна шарка (гравюра, ръб, отблясъци) или е
 * много по-светло/по-тъмно от стената със сиянието (A ÷ (1 + (r/R)²)), а гладкото сияние върху стената няма шарка.
 * Лъчът свършва там, където след ивица без шарка започва чиста стена; тъмните части (рамото) го спират.
 * Очертанието се изглажда по ъгъла (медиана), затова петнистата гравюра не прави дупки.
 * α: основа ALPHA_SHADE (тонът на стъклото) плюс колко по-светло или по-тъмно е стъклото от стената със сиянието
 * (отблясъци и ръб остават почти изцяло), меко към ръба. Шарката на старата стена е под прага на шума и не минава.
 */
function lampShade(photo: Pixels, masks: RoomMasks, area: LampArea, bulbs: { x: number; y: number; r: number }[], field: Float32Array) {
  const { width: W, data } = photo;
  const { X0, X1, Y0, Y1, core, lumAt, toCell } = area;
  const bw = X1 - X0, bh = Y1 - Y0, n = bw * bh;
  if (!bulbs.length || n < 64) return;
  const lum = new Float32Array(n), wallLum = new Float32Array(n), dark = new Uint8Array(n);
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      const X = X0 + x, Y = Y0 + y, k = Y * W + X, i = y * bw + x;
      lum[i] = 0.299 * data[k * 4] + 0.587 * data[k * 4 + 1] + 0.114 * data[k * 4 + 2];
      const [cx, cy] = toCell(X, Y);
      // стената със сиянието (както е била на снимката, без стъклото), 0..255
      const g = 0.2126 * field[k * 3] + 0.7152 * field[k * 3 + 1] + 0.0722 * field[k * 3 + 2];
      wallLum[i] = toSrgb(Math.min(1, toLin(Math.max(1, lumAt(cx, cy))) * (1 + g)));
      // тъмните части (рамо, чашка) и каквото моделът е видял уверено остават както са
      dark[i] = lum[i] < lumAt(cx, cy) * 0.8 || masks.front[k] >= 128 || (masks.wall[k] < 40 && lum[i] < core) ? 1 : 0;
    }
  // дребната шарка: разликата от средното на съседите (без тъмните), после средно в малко прозорче
  const local = (src: Float32Array, r: number) => {
    const out = new Float32Array(n);
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++) {
        let s = 0, c = 0;
        for (let yy = Math.max(0, y - r); yy <= Math.min(bh - 1, y + r); yy++)
          for (let xx = Math.max(0, x - r); xx <= Math.min(bw - 1, x + r); xx++) {
            const j = yy * bw + xx;
            if (dark[j]) continue;
            s += src[j];
            c++;
          }
        out[y * bw + x] = c ? s / c : 0;
      }
    return out;
  };
  const mean = local(lum, 2);
  const hp = new Float32Array(n);
  for (let i = 0; i < n; i++) hp[i] = dark[i] ? 0 : Math.abs(lum[i] - mean[i]);
  const detail = local(hp, 3);
  // колко се отклонява от стената със сиянието (−1..1): стъклото е по-светло (или по-тъмно по ръба)
  const off = (i: number) => (lum[i] >= wallLum[i] ? (lum[i] - wallLum[i]) / Math.max(1, 255 - wallLum[i]) : (lum[i] - wallLum[i]) / Math.max(1, wallLum[i]));
  // шумът на чистата стена: далеч от крушките, не тъмно
  const far: number[] = [], farOff: number[] = [];
  for (let y = 0; y < bh; y += 2)
    for (let x = 0; x < bw; x += 2) {
      const i = y * bw + x;
      if (dark[i]) continue;
      if (bulbs.some((b) => Math.hypot(X0 + x - b.x, Y0 + y - b.y) < b.r * 9)) continue;
      far.push(detail[i]);
      farOff.push(Math.abs(off(i)));
    }
  if (far.length < 40) return;
  far.sort((p, q) => p - q);
  farOff.sort((p, q) => p - q);
  const tDetail = Math.max(1, far[Math.floor(far.length * 0.9)] * 2.2);
  const tOff = Math.max(0.06, farOff[Math.floor(farOff.length * 0.9)] * 2);
  const glassy = (i: number) => lum[i] >= core || detail[i] > tDetail || Math.abs(off(i)) > tOff * 2.5;
  const RAYS = 72;
  const alpha = new Float32Array(n);
  for (const bulb of bulbs) {
    // мрежа по ъгъл и разстояние от крушката: колко от точките във всяка клетка са „стъкло“ и колко са тъмни
    const rMax = Math.min(bulb.r * 10, Math.max(bw, bh)), dr = Math.max(1, bulb.r * 0.2), bins = Math.ceil(rMax / dr);
    const all = new Float32Array(RAYS * bins), glass = new Float32Array(RAYS * bins), shadow = new Float32Array(RAYS * bins);
    for (let y = Math.max(0, Math.floor(bulb.y - rMax) - Y0); y < Math.min(bh, Math.ceil(bulb.y + rMax) - Y0); y++)
      for (let x = Math.max(0, Math.floor(bulb.x - rMax) - X0); x < Math.min(bw, Math.ceil(bulb.x + rMax) - X0); x++) {
        const dx = X0 + x + 0.5 - bulb.x, dy = Y0 + y + 0.5 - bulb.y, r = Math.hypot(dx, dy);
        if (r >= rMax) continue;
        let t = (Math.atan2(dy, dx) / (2 * Math.PI)) * RAYS;
        if (t < 0) t += RAYS;
        const c = (Math.floor(t) % RAYS) * bins + Math.floor(r / dr), i = y * bw + x;
        all[c]++;
        if (dark[i]) shadow[c]++;
        else if (glassy(i)) glass[c]++;
      }
    // по всеки лъч (със съседите ±2) навън: докъдето клетките са поне 30 % стъкло, с празнини до 1,5 крушки
    const edge = new Float32Array(RAYS);
    let open = 0;
    const gapBins = Math.ceil((bulb.r * 1.5) / dr);
    for (let a = 0; a < RAYS; a++) {
      let last = bulb.r, quiet = 0, closed = false;
      for (let b = Math.floor(bulb.r / dr); b < bins; b++) {
        let s = 0, g = 0, d = 0;
        for (let k = -2; k <= 2; k++)
          for (let m = -1; m <= 1; m++) {
            const bb = b + m;
            if (bb < 0 || bb >= bins) continue;
            const c = ((a + k + RAYS) % RAYS) * bins + bb;
            s += all[c]; g += glass[c]; d += shadow[c];
          }
        if (!s) break;
        if (d / s > 0.5 && b * dr > bulb.r * 1.5) { closed = true; break; }
        if (g / Math.max(1, s - d) >= SHADE_FILL) { last = (b + 1) * dr; quiet = 0; }
        else if (++quiet > gapBins) { closed = true; break; }
      }
      edge[a] = last;
      if (!closed) open++;
    }
    // шарката не свършва никъде наоколо: това е шарка на стената или петна от светлината, не отделен абажур
    if (open > RAYS / 2) continue;
    // очертанието: медиана по 13 съседни лъча (без дупки от петнистата гравюра и без игли от светли петна по
    // стената), после изпъкнала обвивка: абажурите (кълбо, конус, цилиндър) са изпъкнали
    const med: [number, number][] = [];
    for (let a = 0; a < RAYS; a++) {
      const v: number[] = [];
      for (let d = -6; d <= 6; d++) v.push(edge[(a + d + RAYS) % RAYS]);
      v.sort((p, q) => p - q);
      const ang = (2 * Math.PI * (a + 0.5)) / RAYS;
      med.push([v[6] * Math.cos(ang), v[6] * Math.sin(ang)]);
    }
    const hull = convexHull(med);
    const hullR = new Float32Array(RAYS), outline = new Float32Array(RAYS);
    for (let a = 0; a < RAYS; a++) {
      const ang = (2 * Math.PI * (a + 0.5)) / RAYS, ux = Math.cos(ang), uy = Math.sin(ang);
      let best = 0;
      for (let j = 0; j < hull.length; j++) {
        const [px, py] = hull[j], [qx, qy] = hull[(j + 1) % hull.length];
        // лъчът t·u пресича отсечката p + s·(q − p)
        const ex = qx - px, ey = qy - py, det = ex * uy - ey * ux;
        if (Math.abs(det) < 1e-9) continue;
        const t = (ex * py - ey * px) / det, s = (ux * py - uy * px) / det;
        if (s >= -1e-6 && s <= 1 + 1e-6 && t > best) best = t;
      }
      // ръбът на стъклото е по-слаб от гравюрата и прагът го изпуска: очертанието се разширява с половин крушка
      hullR[a] = best + bulb.r * 0.5;
    }
    // ъглите на обвивката се закръглят леко
    for (let a = 0; a < RAYS; a++) {
      let sum = 0;
      for (let d = -2; d <= 2; d++) sum += hullR[(a + d + RAYS) % RAYS];
      outline[a] = sum / 5;
    }
    const sorted = [...outline].sort((p, q) => p - q);
    // гола крушка без абажур: очертанието е колкото самата крушка
    if (sorted[RAYS >> 1] < bulb.r * 1.8) continue;
    const feather = Math.max(1.5, bulb.r * 0.25);
    const reach = sorted[RAYS - 1] + feather;
    for (let y = Math.max(0, Math.floor(bulb.y - reach) - Y0); y < Math.min(bh, Math.ceil(bulb.y + reach) - Y0); y++)
      for (let x = Math.max(0, Math.floor(bulb.x - reach) - X0); x < Math.min(bw, Math.ceil(bulb.x + reach) - X0); x++) {
        const i = y * bw + x;
        if (dark[i]) continue;
        const dx = X0 + x + 0.5 - bulb.x, dy = Y0 + y + 0.5 - bulb.y, r = Math.hypot(dx, dy);
        let t = (Math.atan2(dy, dx) / (2 * Math.PI)) * RAYS;
        if (t < 0) t += RAYS;
        const a0 = Math.floor(t) % RAYS, a1 = (a0 + 1) % RAYS, f = t - Math.floor(t);
        const rim = outline[a0] * (1 - f) + outline[a1] * f;
        const inside = Math.min(1, Math.max(0, (rim + feather * 0.5 - r) / feather));
        if (inside <= 0) continue;
        const o = off(i);
        // светлото стъкло (гравюра, отблясъци) остава почти изцяло; по-тъмното само при ясен ръб (сиянието до крушката
        // е оценено по-силно, отколкото е зад стъклото, затова малко по-тъмно не значи ръб)
        const a = Math.min(ALPHA_GLASS_MAX, ALPHA_SHADE + Math.max(0, o - tOff * 0.5) * 1.4 + Math.max(0, -o - 0.25) * 1.2);
        alpha[i] = Math.max(alpha[i], a * inside * inside * (3 - 2 * inside));
      }
  }
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      const i = y * bw + x;
      if (alpha[i] <= 0) continue;
      const k = (Y0 + y) * W + X0 + x;
      masks.wall[k] = Math.min(masks.wall[k], Math.round(255 * (1 - alpha[i])));
    }
}

/** Абажурът: колко от стъклото остава винаги (тонът му), и най-много */
const ALPHA_SHADE = 0.3;
const ALPHA_GLASS_MAX = 0.92;
/** Клетка от мрежата около крушката е „стъкло“, ако поне такава част от точките ѝ има шарка или е много по-светла */
const SHADE_FILL = 0.2;

/** Колко трябва да се различава цветът (от 255) от стената наоколо, за да е „предмет“, а не сянка */
const ODD_COLOUR = 30;
/** Яркост (0..255), над която точката е самата крушка на светеща лампа, а не сиянието около нея (и поне 1,8 пъти стената) */
const GLOW_CORE = 215;
/** Същото за средния цвят на клетка от смалената снимка (крушката е по-малка от клетката) */
const GLOW_CELL = 200;

/**
 * Разликата между цвета на пиксела и цвета на стената (0..255). По-светъл пиксел със същия оттенък е светлина върху
 * стената (петно от лампа или прозорец), не предмет: за него се гледа само оттенъкът.
 */
function apart(r: number, g: number, b: number, wr: number, wg: number, wb: number): number {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b, wall = 0.299 * wr + 0.587 * wg + 0.114 * wb;
  if (lum > wall && lum > 1) {
    const k = wall / lum;
    r *= k; g *= k; b *= k;
  }
  return Math.max(Math.abs(r - wr), Math.abs(g - wg), Math.abs(b - wb));
}

/** Изпъкналата обвивка на точки (монотонна верига), по посока на часовника в координатите на снимката */
function convexHull(points: [number, number][]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
