/**
 * Намиране на дъските в мострата (решение 4, Фаза 4). Чисти функции върху сиво изображение — без файлове,
 * за да се тестват. Скриптът `scripts/visualizer/floors.ts` реже по тези резултати.
 *
 * Фугата между две дъски е тясна тъмна линия, която минава през (почти) цялата мостра. Шарката на дървото
 * също дава тъмни линии по дължината, но те не са прави и не стигат от край до край — по това се различават.
 */

export interface Gray {
  width: number;
  height: number;
  /** 0..255, ред по ред */
  data: Uint8Array | Uint8ClampedArray;
}

export const at = (g: Gray, x: number, y: number) => g.data[y * g.width + x];

/** Обръща изображението (x↔y), за да търсим фуги само в една посока */
export function transpose(g: Gray): Gray {
  const out = new Uint8Array(g.width * g.height);
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) out[x * g.height + y] = g.data[y * g.width + x];
  return { width: g.height, height: g.width, data: out };
}

/**
 * За всяка колона: каква част от редовете имат тъмна линия там (по-тъмно от съседите на ±reach px с поне `drop`).
 * Пропуска се по ред, ако линията е с 1 px встрани (леко наклонена снимка).
 */
export function seamScore(g: Gray, reach = 4, drop = 5, x0 = 0, x1 = g.width, y0 = 0, y1 = g.height): Float32Array {
  const score = new Float32Array(g.width);
  for (let y = y0; y < y1; y++) {
    const row = y * g.width;
    for (let x = Math.max(x0, reach); x < Math.min(x1, g.width - reach); x++) {
      const v = g.data[row + x];
      const side = (g.data[row + x - reach] + g.data[row + x + reach]) / 2;
      if (side - v >= drop) score[x]++;
    }
  }
  const n = y1 - y0;
  // ±1 px толеранс
  const out = new Float32Array(g.width);
  for (let x = 0; x < g.width; x++) out[x] = Math.max(score[x - 1] ?? 0, score[x], score[x + 1] ?? 0) / n;
  return out;
}

/** Върховете над прага, поне `minGap` px един от друг (взима по-силния) */
export function peaks(score: Float32Array, threshold: number, minGap: number): number[] {
  const cand: number[] = [];
  for (let x = 0; x < score.length; x++) if (score[x] >= threshold) cand.push(x);
  cand.sort((a, b) => score[b] - score[a]);
  const out: number[] = [];
  for (const x of cand) if (out.every((p) => Math.abs(p - x) >= minGap)) out.push(x);
  return out.sort((a, b) => a - b);
}

export interface Strip {
  /** граници по x (вкл. x0, без x1) в координатите на ориентираното изображение */
  x0: number;
  x1: number;
  /** цяла ширина (между две фуги) или отрязана от края на снимката */
  full: boolean;
}

export interface PlankLayout {
  /** true = дъските в снимката са вертикални (фугите са колони) */
  vertical: boolean;
  seams: number[];
  strips: Strip[];
  /** медианна ширина на цяла дъска в px (на ориентираното изображение) */
  stripPx: number;
  /** колко равномерни са фугите: (макс − мин) / медиана на целите дъски */
  spread: number;
  /** сила на най-слабата приета фуга (0..1) */
  minScore: number;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/** Дългите фуги в една посока: колони, в които тъмната линия минава през ≥ `threshold` от редовете */
export function findStrips(g: Gray, vertical: boolean, threshold = 0.5): PlankLayout {
  const score = seamScore(g);
  const minGap = Math.max(12, Math.round(g.width * 0.04));
  // фуга до самия край на снимката не ни трябва (там дъската е отрязана и без нея)
  const seams = peaks(score, threshold, minGap).filter((x) => x > minGap / 2 && x < g.width - minGap / 2);
  return layoutFrom(g.width, vertical, seams, score);
}

function layoutFrom(width: number, vertical: boolean, seams: number[], score: Float32Array): PlankLayout {
  const bounds = [0, ...seams, width];
  const strips: Strip[] = [];
  for (let i = 0; i < bounds.length - 1; i++) strips.push({ x0: bounds[i], x1: bounds[i + 1], full: i > 0 && i < bounds.length - 2 });
  const fullW = strips.filter((s) => s.full).map((s) => s.x1 - s.x0);
  const stripPx = median(fullW);
  const spread = fullW.length ? (Math.max(...fullW) - Math.min(...fullW)) / stripPx : 1;
  // отрязаните от края са „цели“, ако са почти колкото медианата (снимката е изрязана по фуга)
  for (const s of strips) if (!s.full && stripPx && s.x1 - s.x0 >= stripPx * 0.92 && s.x1 - s.x0 <= stripPx * 1.08) s.full = true;
  return { vertical, seams, strips, stripPx, spread, minScore: seams.length ? Math.min(...seams.map((x) => score[x])) : 0 };
}

/**
 * Равномерна мрежа от фуги: от всички кандидати се взима подмножеството, което стои през еднаква стъпка
 * (дъските са еднакво широки). Така линиите от шарката, които не са на стъпката, отпадат.
 */
export function periodicStrips(g: Gray, vertical: boolean, threshold = 0.4): PlankLayout | null {
  const score = seamScore(g);
  const minGap = Math.max(12, Math.round(g.width * 0.04));
  const cand = peaks(score, threshold, Math.round(minGap / 2)).filter((x) => x > minGap / 2 && x < g.width - minGap / 2);
  let best: { seams: number[]; value: number } | null = null;
  for (let i = 0; i < cand.length; i++)
    for (let j = i + 1; j < cand.length; j++) {
      const period = cand[j] - cand[i];
      if (period < minGap) continue;
      const tol = Math.max(2, period * 0.03);
      const seams: number[] = [];
      let expected = 0;
      for (let k = Math.ceil((minGap / 2 - cand[i]) / period); cand[i] + k * period < g.width - minGap / 2; k++) {
        const pos = cand[i] + k * period;
        expected++;
        const hit = cand.filter((c) => Math.abs(c - pos) <= tol).sort((a, b) => score[b] - score[a])[0];
        if (hit !== undefined) seams.push(hit);
      }
      // всички очаквани фуги трябва да ги има (най-много една липсваща при 5+)
      if (seams.length < 2 || expected - seams.length > (expected >= 5 ? 1 : 0)) continue;
      const value = seams.reduce((a, x) => a + score[x], 0);
      if (!best || value > best.value) best = { seams, value };
    }
  if (!best) return null;
  const l = layoutFrom(g.width, vertical, best.seams, score);
  return l.strips.filter((s) => s.full).length >= 2 && l.spread <= 0.12 ? l : null;
}

/**
 * Челните фуги в една дъска: редове, в които тъмна линия минава през ≥ `threshold` от ширината на дъската.
 * Търсят се в транспонираното парче на дъската.
 */
export function endJoints(g: Gray, strip: Strip, threshold = 0.6, minGapPx = 40): number[] {
  const inset = Math.round((strip.x1 - strip.x0) * 0.08);
  // ред по ред: каква част от колоните в дъската са по-тъмни от редовете на ±4
  const reach = 4;
  const score = new Float32Array(g.height);
  for (let y = reach; y < g.height - reach; y++) {
    let n = 0;
    let hit = 0;
    for (let x = strip.x0 + inset; x < strip.x1 - inset; x++) {
      const v = at(g, x, y);
      const side = (at(g, x, y - reach) + at(g, x, y + reach)) / 2;
      if (side - v >= 5) hit++;
      n++;
    }
    score[y] = n ? hit / n : 0;
  }
  const sm = new Float32Array(g.height);
  for (let y = 0; y < g.height; y++) sm[y] = Math.max(score[y - 1] ?? 0, score[y], score[y + 1] ?? 0);
  return peaks(sm, threshold, minGapPx).filter((y) => y > minGapPx / 2 && y < g.height - minGapPx / 2);
}

export interface Piece {
  /** правоъгълник в ориентираното изображение: x по ширината на дъската, y по дължината */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** номер на дъската (колоната) в мострата */
  strip: number;
}

/** Парчетата: всяка цяла дъска, разрязана по челните фуги; без краищата на фугите и без къси парчета */
export function pieces(g: Gray, layout: PlankLayout, minLengthPx: number): Piece[] {
  const out: Piece[] = [];
  layout.strips.forEach((s, i) => {
    if (!s.full) return;
    // махаме ръба на фугата (фаската): шейдърът рисува своя
    const trim = Math.max(1, Math.round((s.x1 - s.x0) * 0.035));
    const joints = endJoints(g, s);
    const ys = [0, ...joints, g.height];
    for (let j = 0; j < ys.length - 1; j++) {
      const y0 = ys[j] + (j > 0 ? 3 : 0);
      const y1 = ys[j + 1] - (j < ys.length - 2 ? 3 : 0);
      if (y1 - y0 >= minLengthPx) out.push({ x0: s.x0 + trim, x1: s.x1 - trim, y0, y1, strip: i });
    }
  });
  return out;
}

/**
 * Най-добрата наредба в една посока: прагът за фуга се вдига, докато фугите станат равномерни
 * (истинските дъски са с еднаква ширина, а линиите от шарката — не).
 */
export function bestStrips(g: Gray, vertical: boolean, maxSpread = 0.12): PlankLayout | null {
  for (let t = 0.45; t <= 0.951; t += 0.05) {
    const l = findStrips(g, vertical, t);
    if (l.strips.filter((s) => s.full).length >= 2 && l.spread <= maxSpread) return l;
  }
  return periodicStrips(g, vertical);
}

/** Двете посоки; печели тази с повече цели дъски, после с по-силни фуги */
export function detectPlanks(g: Gray): { layout: PlankLayout; oriented: Gray } | null {
  const t = transpose(g);
  const opts = [
    { layout: bestStrips(g, true), oriented: g },
    { layout: bestStrips(t, false), oriented: t },
  ].filter((o): o is { layout: PlankLayout; oriented: Gray } => !!o.layout);
  opts.sort(
    (a, b) =>
      b.layout.strips.filter((s) => s.full).length - a.layout.strips.filter((s) => s.full).length || b.layout.minScore - a.layout.minScore,
  );
  return opts[0] ?? null;
}
