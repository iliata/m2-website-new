/**
 * Автоматичната проверка „може ли този продукт да се пробва във визуализатора“ (решение 13 от 2026-12-06:
 * без ръчен преглед). Чисти функции върху пикселите на снимката на продукта; скриптът е scripts/visualizer/tryable.ts.
 *
 * Проверката е нарочно строга: по-добре продуктът да липсва във визуализатора, отколкото да изглежда грозно.
 *  - плочки и стенни пана: снимката трябва да е плоска (една плочка отпред, без стая, без надписи) и
 *    отношението на страните ѝ да съвпада с размера от данните;
 *  - врати и санитария: един предмет на чист бял фон, който се изрязва без дупки.
 * Нищо не се измисля: размерът идва само от данните; липсва ли, продуктът не влиза.
 */

export interface Rgb {
  width: number;
  height: number;
  /** RGB, по 3 байта на пиксел */
  data: Uint8Array | Buffer;
}

export interface Box { x: number; y: number; w: number; h: number }

const WHITE = 244;
const isWhite = (d: Rgb["data"], i: number, level = WHITE) => d[i] >= level && d[i + 1] >= level && d[i + 2] >= level;

/** Кутията на всичко, което не е бял фон (ред или колона се броят, ако поне 1,5% от тях не са бели) */
export function contentBox(img: Rgb): Box | null {
  const { width: W, height: H, data } = img;
  const rows = new Uint32Array(H), cols = new Uint32Array(W);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (!isWhite(data, (y * W + x) * 3)) { rows[y]++; cols[x]++; }
  const first = (a: Uint32Array, min: number) => a.findIndex((v) => v > min);
  const last = (a: Uint32Array, min: number) => { for (let i = a.length - 1; i >= 0; i--) if (a[i] > min) return i; return -1; };
  const x0 = first(cols, H * 0.015), x1 = last(cols, H * 0.015), y0 = first(rows, W * 0.015), y1 = last(rows, W * 0.015);
  if (x0 < 0 || y0 < 0 || x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Размер на плочката от името („60/120“, „21.4/61“, „20x100“), в мм; числата в името са в сантиметри */
export function sizeFromName(name: string): [number, number] | null {
  const m = name.match(/(\d{1,3}(?:[.,]\d)?)\s*[/xхXХ×]\s*(\d{1,3}(?:[.,]\d)?)(?![\d.,]*\s*(?:мм|mm))/u);
  if (!m) return null;
  const a = Number(m[1].replace(",", ".")) * 10, b = Number(m[2].replace(",", ".")) * 10;
  return a >= 40 && b >= 40 && a <= 3300 && b <= 3300 ? [a, b] : null;
}

export interface FlatCheck {
  ok: boolean;
  reason?: string;
  /** числата, по които е решено (за отчета) */
  metrics: Record<string, number>;
}

const lum = (d: Rgb["data"], i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/**
 * Плоска ли е снимката (една плочка или пано отпред)? img е вече изрязаната по кутията снимка, смалена до ~256 px.
 * ratio: ширина ÷ височина на продукта от данните (в едната или другата посока). null = снимката е мостра от
 * повърхността (част от плочката), не цяла плочка: отношението не се гледа, но праговете са по-строги.
 */
export function flatCheck(img: Rgb, ratio: number | null): FlatCheck {
  const { width: W, height: H, data } = img;
  const metrics: Record<string, number> = {};
  const r = W / H;
  const sample = ratio === null;
  if (ratio !== null) {
    const off = Math.min(Math.abs(Math.log(r / ratio)), Math.abs(Math.log(r * ratio)));
    metrics.ratioOff = +off.toFixed(3);
    if (off > 0.075) return { ok: false, reason: "отношението на страните не съвпада с размера от данните", metrics };
  } else if (r > 4 || r < 0.25) return { ok: false, reason: "снимката е тясна лента, не мостра", metrics };

  // бели ъгли → предметът не запълва кутията (снимка под ъгъл или изрязан предмет)
  let whiteCorner = 0;
  const cw = Math.max(2, Math.round(W * 0.04)), ch = Math.max(2, Math.round(H * 0.04));
  for (const [cx, cy] of [[0, 0], [W - cw, 0], [0, H - ch], [W - cw, H - ch]]) {
    let white = 0;
    for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) if (isWhite(data, (y * W + x) * 3, 250)) white++;
    if (white > cw * ch * 0.9) whiteCorner++;
  }
  metrics.whiteCorners = whiteCorner;

  // средният цвят по мрежа 5 × 5: стая има тъмни и светли области, плочката е равна
  const G = 5;
  const means: number[][] = [];
  const all = [0, 0, 0];
  for (let gy = 0; gy < G; gy++)
    for (let gx = 0; gx < G; gx++) {
      const m = [0, 0, 0];
      let n = 0;
      for (let y = Math.floor((gy * H) / G); y < Math.floor(((gy + 1) * H) / G); y++)
        for (let x = Math.floor((gx * W) / G); x < Math.floor(((gx + 1) * W) / G); x++) {
          const i = (y * W + x) * 3;
          m[0] += data[i]; m[1] += data[i + 1]; m[2] += data[i + 2];
          n++;
        }
      means.push(m.map((v) => v / n));
      for (let c = 0; c < 3; c++) all[c] += m[c] / n / (G * G);
    }
  const dist = means.map((m) => Math.hypot(m[0] - all[0], m[1] - all[1], m[2] - all[2]));
  metrics.blockMax = +Math.max(...dist).toFixed(1);
  metrics.blockMean = +(dist.reduce((a, b) => a + b, 0) / dist.length).toFixed(1);
  if (sample && whiteCorner >= 1) return { ok: false, reason: "предметът не запълва кадъра (бели ъгли)", metrics };
  if (whiteCorner >= 2 && metrics.blockMax > 12) return { ok: false, reason: "предметът не запълва кадъра (бели ъгли)", metrics };
  if (metrics.blockMax > (sample ? 26 : 34) || metrics.blockMean > (sample ? 11 : 15)) return { ok: false, reason: "снимката не е равна повърхност (стая или няколко цвята)", metrics };

  // надписи и кръгчета: пиксели, много различни от околните (на плочка почти няма)
  let far = 0, vivid = 0, edges = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const gi = Math.min(G - 1, Math.floor((y * G) / H)) * G + Math.min(G - 1, Math.floor((x * G) / W));
      const m = means[gi];
      if (Math.abs(lum(data, i) - (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2])) > 78) far++;
      const max = Math.max(data[i], data[i + 1], data[i + 2]), min = Math.min(data[i], data[i + 1], data[i + 2]);
      const mMax = Math.max(m[0], m[1], m[2]), mMin = Math.min(m[0], m[1], m[2]);
      if (max - min > 90 && max - min > (mMax - mMin) * 2 + 50) vivid++;
      if (x > 0 && y > 0 && x < W - 1 && y < H - 1) {
        const gx = lum(data, i + 3) - lum(data, i - 3), gy = lum(data, i + W * 3) - lum(data, i - W * 3);
        if (Math.hypot(gx, gy) > 70) edges++;
      }
    }
  const n = W * H;
  metrics.far = +((100 * far) / n).toFixed(2);
  metrics.vivid = +((100 * vivid) / n).toFixed(2);
  metrics.edges = +((100 * edges) / n).toFixed(2);
  if (metrics.vivid > 0.6) return { ok: false, reason: "цветни петна върху снимката (кръгчета, предмети)", metrics };
  if (metrics.far > 3.5) return { ok: false, reason: "резки тъмни или светли петна (надписи, предмети)", metrics };
  if (metrics.edges > (sample ? 6 : 9)) return { ok: false, reason: "много резки ръбове (стая, мебели, надписи)", metrics };

  // кръгчета с цветове и надписи по края на снимката: там има много повече дребни ръбове, отколкото във вътрешността
  const extra = decoration(img);
  metrics.decoration = +extra.toFixed(1);
  if (extra > 3) return { ok: false, reason: "надписи или кръгчета с цветове по края на снимката", metrics };
  const discs = flatDiscs(img);
  metrics.discs = discs;
  if (discs >= 3) return { ok: false, reason: "надписи или кръгчета с цветове по края на снимката", metrics };
  const blobs = sideBlobs(img);
  metrics.sideBlobs = +blobs.toFixed(3);
  if (blobs > 0.05) return { ok: false, reason: "надписи или кръгчета с цветове по края на снимката", metrics };

  // няколко плочки или дъски в една снимка: права фуга по цялата дължина
  const joint = jointDepth(img);
  metrics.joint = +joint.toFixed(1);
  if (joint > 9) return { ok: false, reason: "в снимката има няколко плочки (вижда се фуга)", metrics };
  const line = gridLine(img);
  metrics.gridLine = +line.toFixed(1);
  if (line > 5.5) return { ok: false, reason: "в снимката има няколко плочки (вижда се фуга)", metrics };

  // предмет, сниман на гладък фон (плоча, подпряна в студио): релефът е само в средата, а по края е гладко
  const back = backdrop(img);
  metrics.backdrop = +back.toFixed(1);
  if (back > 3) return { ok: false, reason: "продуктът е сниман на фон, не е равна повърхност", metrics };
  return { ok: true, metrics };
}

/**
 * Колко пъти релефът (дребните разлики между съседни пиксели) в средата на снимката надвишава този по края ѝ,
 * по мрежа 10 × 10. При плочка, снимана отгоре, е около 1: шарката е навсякъде еднаква. При предмет на гладък
 * фон е много над 1.
 */
export function backdrop(img: Rgb): number {
  const { width: W, height: H, data } = img;
  const G = 10;
  if (W < G * 4 || H < G * 4) return 0;
  const sum = new Float64Array(G * G), count = new Float64Array(G * G);
  for (let y = 0; y < H - 1; y++)
    for (let x = 0; x < W - 1; x++) {
      const i = (y * W + x) * 3;
      const l = lum(data, i);
      const g = Math.min(G - 1, Math.floor((y * G) / H)) * G + Math.min(G - 1, Math.floor((x * G) / W));
      sum[g] += Math.abs(lum(data, i + 3) - l) + Math.abs(lum(data, i + W * 3) - l);
      count[g]++;
    }
  const ring: number[] = [], core: number[] = [];
  for (let gy = 0; gy < G; gy++)
    for (let gx = 0; gx < G; gx++) {
      const e = sum[gy * G + gx] / Math.max(1, count[gy * G + gx]);
      if (gx === 0 || gy === 0 || gx === G - 1 || gy === G - 1) ring.push(e);
      else if (gx >= 3 && gx <= 6 && gy >= 3 && gy <= 6) core.push(e);
    }
  const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
  return median(core) / (median(ring) + 0.25);
}

/**
 * Дребните ръбове по мрежа 8 × 8: колко пъти най-наситената клетка в дясната колона или долния ред надвишава
 * обичайното за вътрешността. Шарката на плочката е равномерна; кръгчетата с цветове и надписите са само по края.
 */
export function decoration(img: Rgb): number {
  const { width: W, height: H, data } = img;
  const G = 8;
  const count = new Float32Array(G * G), total = new Float32Array(G * G);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 3;
      const gx = lum(data, i + 3) - lum(data, i - 3), gy = lum(data, i + W * 3) - lum(data, i - W * 3);
      const cell = Math.min(G - 1, Math.floor((y * G) / H)) * G + Math.min(G - 1, Math.floor((x * G) / W));
      total[cell]++;
      if (Math.hypot(gx, gy) > 9) count[cell]++;
    }
  const inner: number[] = [];
  let border = 0;
  for (let gy = 0; gy < G; gy++)
    for (let gx = 0; gx < G; gx++) {
      const d = count[gy * G + gx] / Math.max(1, total[gy * G + gx]);
      if (gx === G - 1 || gy === G - 1) border = Math.max(border, d);
      else if (gx > 0 && gy > 0) inner.push(d);
    }
  inner.sort((a, b) => a - b);
  const usual = inner[Math.floor(inner.length * 0.8)] ?? 0;
  return border / (usual + 0.025);
}

/**
 * Кръгчетата с цветове вдясно: съвсем равни петна (нарисувани, не снимани), чийто цвят се различава от плочката.
 * Връща броя на такива квадратчета 6 × 6 px в дясната една шеста от снимката.
 */
export function flatDiscs(img: Rgb): number {
  const { width: W, height: H, data } = img;
  const S = 6;
  // обичайният цвят на плочката: медианата по редица точки от лявата част
  const samples: number[][] = [[], [], []];
  for (let y = 4; y < H; y += 9) for (let x = 4; x < W * 0.8; x += 9) for (let c = 0; c < 3; c++) samples[c].push(data[(y * W + x) * 3 + c]);
  const usual = samples.map((v) => v.sort((a, b) => a - b)[v.length >> 1] ?? 0);
  let found = 0;
  for (let y = 0; y + S <= H; y += S)
    for (let x = Math.floor(W * 0.83); x + S <= W; x += S) {
      const sum = [0, 0, 0], sq = [0, 0, 0];
      for (let dy = 0; dy < S; dy++)
        for (let dx = 0; dx < S; dx++)
          for (let c = 0; c < 3; c++) {
            const v = data[((y + dy) * W + x + dx) * 3 + c];
            sum[c] += v;
            sq[c] += v * v;
          }
      const n = S * S;
      const mean = sum.map((v) => v / n);
      const dev = Math.max(...sq.map((v, c) => Math.sqrt(Math.max(0, v / n - mean[c] * mean[c]))));
      if (dev < 1.3 && Math.max(...mean.map((v, c) => Math.abs(v - usual[c]))) > 13) found++;
    }
  return found;
}

/**
 * Кръгчета с мостри на другите цветове вдясно (и те са снимани, не са равни): ред по ред се сравнява средният цвят
 * на дясната ивица със съседната. Връща частта от редовете, в които разликата е голяма.
 */
export function sideBlobs(img: Rgb): number {
  const { width: W, height: H, data } = img;
  const band = (y: number, from: number, to: number) => {
    const m = [0, 0, 0];
    const x0 = Math.floor(W * from), x1 = Math.max(x0 + 1, Math.floor(W * to));
    for (let x = x0; x < x1; x++) for (let c = 0; c < 3; c++) m[c] += data[(y * W + x) * 3 + c];
    return m.map((v) => v / (x1 - x0));
  };
  const differ = (a: number[], b: number[]) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) > 13;
  let rows = 0, usual = 0;
  for (let y = 0; y < H; y++) {
    const next = band(y, 0.68, 0.82);
    if (differ(band(y, 0.87, 0.97), next) || differ(band(y, 0.885, 0.945), next)) rows++;
    // същото във вътрешността: плочка с жилки се различава навсякъде, не само вдясно
    if (differ(band(y, 0.5, 0.6), band(y, 0.28, 0.42)) || differ(band(y, 0.12, 0.22), band(y, 0.28, 0.42))) usual++;
  }
  return Math.max(0, rows - 1.5 * usual) / H;
}

/**
 * Най-дълбоката права „бразда“ по цялата дължина или ширина (фуга между две плочки или дъски в една снимка):
 * средната яркост на реда или колоната спрямо съседните. Шарката се усреднява по дължината, фугата — не.
 */
export function jointDepth(img: Rgb): number {
  const { width: W, height: H, data } = img;
  let worst = 0;
  for (const vertical of [false, true]) {
    const N = vertical ? W : H, M = vertical ? H : W;
    const profile = new Float32Array(N);
    for (let a = 0; a < N; a++) {
      let sum = 0;
      for (let b = 0; b < M; b++) sum += lum(data, ((vertical ? b : a) * W + (vertical ? a : b)) * 3);
      profile[a] = sum / M;
    }
    const edge = Math.max(4, Math.round(N * 0.05));
    for (let a = edge; a < N - edge; a++) {
      const around = [profile[a - 4], profile[a - 3], profile[a + 3], profile[a + 4]];
      const low = Math.min(...around), high = Math.max(...around);
      // браздата е по-тъмна (или по-светла) и от двете си страни
      worst = Math.max(worst, low - profile[a], profile[a] - high);
    }
  }
  return worst;
}

/** Колко по-силна е най-силната права вътрешна линия от обичайното (фуга между плочки в снимката) */
export function gridLine(img: Rgb): number {
  const { width: W, height: H, data } = img;
  let worst = 0;
  for (const vertical of [false, true]) {
    const N = vertical ? W : H, M = vertical ? H : W;
    const profile = new Float32Array(N);
    for (let a = 1; a < N - 1; a++) {
      let agree = 0;
      for (let b = 0; b < M; b++) {
        const x = vertical ? a : b, y = vertical ? b : a;
        const i = (y * W + x) * 3, step = vertical ? 3 : W * 3;
        // линия: пикселът се отличава в една и съща посока и от двата си съседа
        const d1 = lum(data, i) - lum(data, i - step), d2 = lum(data, i) - lum(data, i + step);
        if ((d1 > 5 && d2 > 5) || (d1 < -5 && d2 < -5) || Math.abs(lum(data, i + step) - lum(data, i - step)) > 14) agree++;
      }
      profile[a] = agree / M;
    }
    const sorted = [...profile.slice(1, N - 1)].sort((p, q) => p - q);
    const median = sorted[sorted.length >> 1] || 0;
    const edge = Math.max(3, Math.round(N * 0.04));
    for (let a = edge; a < N - edge; a++) if (profile[a] > 0.7) worst = Math.max(worst, profile[a] / Math.max(median, 0.1));
  }
  return worst;
}

export interface CutoutCheck {
  ok: boolean;
  reason?: string;
  metrics: Record<string, number>;
  /** 255 = предметът, 0 = фонът; размерът на снимката */
  alpha?: Uint8Array;
  box?: Box;
}

/** Фонът: бялото, свързано с ръба на снимката */
export function backgroundFlood(img: Rgb, level: number): Uint8Array {
  const { width: W, height: H, data } = img;
  const bg = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let head = 0, tail = 0;
  const push = (p: number) => {
    if (bg[p] || !isWhite(data, p * 3, level)) return;
    bg[p] = 1;
    queue[tail++] = p;
  };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (head < tail) {
    const p = queue[head++], x = p % W;
    if (x > 0) push(p - 1);
    if (x < W - 1) push(p + 1);
    if (p >= W) push(p - W);
    if (p < W * (H - 1)) push(p + W);
  }
  return bg;
}

/** Свързаните части на предмета: площите им, от най-голямата */
function components(object: Uint8Array, W: number, H: number): { area: number; box: Box }[] {
  const seen = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  const out: { area: number; box: Box }[] = [];
  for (let start = 0; start < W * H; start++) {
    if (!object[start] || seen[start]) continue;
    let head = 0, tail = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    seen[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const p = queue[head++], x = p % W, y = (p / W) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
        if (q < 0 || q >= W * H || seen[q] || !object[q]) continue;
        seen[q] = 1;
        queue[tail++] = q;
      }
    }
    out.push({ area: tail, box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } });
  }
  return out.sort((a, b) => b.area - a.area);
}

/**
 * Един предмет на чист бял фон ли е (врата отпред, тоалетна, мивка)? Връща и маската за изрязване.
 * kind „door“ иска още изправен правоъгълник с отношение като на врата.
 */
export function cutoutCheck(img: Rgb, kind: "door" | "fixture"): CutoutCheck {
  const { width: W, height: H, data } = img;
  const metrics: Record<string, number> = {};
  const n = W * H;
  // рамката на снимката трябва да е бяла
  let ring = 0, ringWhite = 0;
  const t = Math.max(2, Math.round(Math.min(W, H) * 0.02));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (x >= t && x < W - t && y >= t && y < H - t) continue;
      ring++;
      if (isWhite(data, (y * W + x) * 3, 240)) ringWhite++;
    }
  metrics.whiteBorder = +((100 * ringWhite) / ring).toFixed(1);
  if (ringWhite < ring * 0.97) return { ok: false, reason: "фонът не е чисто бял (снимка в стая или с рамка)", metrics };

  const bg = backgroundFlood(img, WHITE);
  const strict = backgroundFlood(img, 251);
  let area = 0, strictArea = 0;
  const object = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!bg[i]) { object[i] = 1; area++; }
    if (!strict[i]) strictArea++;
  }
  metrics.area = +((100 * area) / n).toFixed(1);
  if (area < n * 0.07) return { ok: false, reason: "предметът е твърде малък в снимката", metrics };
  // бял предмет на бял фон: ако малко по-строг праг за „бяло“ променя силуета, изрязването ще има дупки
  metrics.unstable = +((100 * (strictArea - area)) / area).toFixed(1);
  if (strictArea - area > area * 0.06) return { ok: false, reason: "предметът се слива с белия фон (изрязването би имало дупки)", metrics };

  const parts = components(object, W, H);
  const main = parts[0];
  const extra = parts.slice(1).filter((p) => p.area > n * 0.0006);
  metrics.parts = 1 + extra.length;
  metrics.mainShare = +((100 * main.area) / area).toFixed(1);
  if (main.area < area * 0.93 || extra.length > 3) return { ok: false, reason: "в снимката има няколко предмета или надписи", metrics };

  const { box } = main;
  const fill = main.area / (box.w * box.h);
  metrics.fill = +fill.toFixed(2);
  if (kind === "door") {
    const ratio = box.h / box.w;
    metrics.ratio = +ratio.toFixed(2);
    if (ratio < 1.85 || ratio > 2.75) return { ok: false, reason: "не е една врата отпред (отношението на страните)", metrics };
    if (box.h < H * 0.6) return { ok: false, reason: "вратата е малка в снимката", metrics };
    if (fill < 0.93) return { ok: false, reason: "вратата не е снимана право отпред (не е правоъгълник)", metrics };
  } else {
    if (fill < 0.3) return { ok: false, reason: "тънки линии или чертеж, не снимка на предмет", metrics };
    // чертеж или надпис: почти няма вътрешност
    let inner = 0;
    for (let y = box.y + 2; y < box.y + box.h - 2; y++)
      for (let x = box.x + 2; x < box.x + box.w - 2; x++) {
        const p = y * W + x;
        if (object[p] && object[p - 2] && object[p + 2] && object[p - 2 * W] && object[p + 2 * W]) inner++;
      }
    metrics.solid = +(inner / main.area).toFixed(2);
    if (inner < main.area * 0.8) return { ok: false, reason: "тънки линии или чертеж, не снимка на предмет", metrics };
    if (box.w < W * 0.25 && box.h < H * 0.25) return { ok: false, reason: "предметът е твърде малък в снимката", metrics };
  }
  // маската: само главната част (дребните петна отпадат)
  const alpha = new Uint8Array(n);
  for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) if (object[y * W + x]) alpha[y * W + x] = 255;
  return { ok: true, metrics, alpha, box };
}
