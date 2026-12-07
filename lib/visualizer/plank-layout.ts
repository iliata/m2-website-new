/**
 * Как се реди подът на дъски: размерите, фаската и подредбата идват от данните на продукта, а не от списък с
 * продукти. Чисти функции (тестове: plank-layout.test.ts). Шейдърът в studio-gl.ts повтаря същите сметки
 * (straightPlank, herringbonePlank, chevronPlank) ред по ред.
 *
 * Данните на продуктите ще се сменят с друг източник, затова нищо тук не разчита на днешните имена: четат се
 * полетата „размер“ (Format), „вид на дъската“ (plankKind), „гланц“ и свободният текст (име, описание, таблица).
 */

export type FloorPattern = "straight" | "herringbone" | "chevron";

export interface Bevel {
  /** 0 = без фаска (дъските опират плътно), 2 = само по дългите страни, 4 = и по късите */
  sides: 0 | 2 | 4;
  /** широчината на скосеното от ръба на едната дъска, мм */
  mm: number;
}

export interface FloorLaying {
  widthMm: number;
  lengthMm: number;
  /** дъските идват в различни дължини (от–до, мм) */
  lengthRangeMm?: [number, number];
  /** размерът го няма в данните: взет е от мострата или е приет обичаен (DEFAULT_PLANK) */
  assumedSize?: "atlas" | "default";
  bevel: Bevel;
  /** подредбите, които продуктът позволява; първата е тази по подразбиране */
  patterns: FloorPattern[];
  /** гланц 0 (мат) … 1 (огледален): колко от отраженията на снимката остават върху новия под */
  gloss: number;
}

/**
 * Неутралните стойности, когато данните липсват (описани и в docs/VISUALIZER.md):
 *  - дъска 190 × 1200 мм: обичаен размер на ламинат и винил на дъски;
 *  - гланц 0,5: копринен мат; отраженията от прозорците се виждат, но не са огледални.
 */
export const DEFAULT_PLANK = { widthMm: 190, lengthMm: 1200 } as const;
export const DEFAULT_GLOSS = 0.5;
/** Фаска „V“ на ламинат и винил е около 1,5 мм от ръба на всяка дъска; микрофаската е под милиметър */
export const BEVEL_MM = 1.5;
export const MICRO_BEVEL_MM = 0.7;
/** Колко най-малко се разминават челните фуги на два съседни реда, като част от дължината на дъската */
export const MIN_STAGGER = 0.18;
/** Ъгълът на срязване при „шеврон“, градуси */
export const CHEVRON_DEG = 45;

const num = (s: string) => Number(s.replace(",", "."));

/**
 * Размер на дъска от свободен текст: „193 x 1380 x 8 mm“, „1380×193“, „120/600/15“, „24,4 х 126,1 см“.
 * Взимат се първите две числа от групата; по-малкото е ширината. Сантиметрите се обръщат в милиметри.
 * Нищо не се измисля: без ясна двойка числа връща празно.
 */
export function parseDimensions(text: string | null | undefined): { widthMm?: number; lengthMm?: number } {
  if (!text) return {};
  const re = /(\d{2,4}(?:[.,]\d{1,2})?)\s*(?:мм|mm|см|cm)?\s*[x×хX/]\s*(\d{2,4}(?:[.,]\d{1,2})?)(?:\s*[x×хX/]\s*\d{1,3}(?:[.,]\d{1,2})?(?:\s*-\s*\d(?:[.,]\d)?)?)?\s*(мм|mm|см|cm)?/gu;
  for (const m of text.matchAll(re)) {
    let a = num(m[1]), b = num(m[2]);
    const unit = m[3]?.toLowerCase();
    if (unit === "см" || unit === "cm") { a *= 10; b *= 10; }
    const width = Math.min(a, b), length = Math.max(a, b);
    // дъска: 5–60 см широка, 30–300 см дълга и поне двойно по-дълга, отколкото е широка
    if (width >= 50 && width <= 600 && length >= 300 && length <= 3000 && length >= width * 1.5) return { widthMm: width, lengthMm: length };
  }
  return {};
}

/**
 * Фаската според текста на продукта: „4V“ / „V4“ → от четирите страни; „2V“ / „V2“ → по дългите страни;
 * „микрофаска“ → тясна, от четирите страни; „фаска“, „V-фуга“, „bevel“ без брой → от четирите страни.
 * Без такава дума → без фаска (тънка линия между дъските).
 */
export function bevelOf(...texts: (string | null | undefined)[]): Bevel {
  const text = texts.filter(Boolean).join(" · ");
  if (/(?<![\p{L}\d])(?:4\s?-?V|V\s?-?4)(?![\p{L}\d])/iu.test(text)) return { sides: 4, mm: BEVEL_MM };
  if (/(?<![\p{L}\d])(?:2\s?-?V|V\s?-?2)(?![\p{L}\d])/iu.test(text)) return { sides: 2, mm: BEVEL_MM };
  if (/микро\s?-?фаск|micro\s?-?bevel/iu.test(text)) return { sides: 4, mm: MICRO_BEVEL_MM };
  if (/фаск|V\s?-\s?фуга|V\s?-?\s?образн|bevel/iu.test(text)) return { sides: 4, mm: BEVEL_MM };
  return { sides: 0, mm: 0 };
}

/**
 * Подредбите, които продуктът позволява. Дъските за „рибена кост“ и „шеврон“ се произвеждат специално (леви и
 * десни, или срязани под ъгъл), затова такъв продукт се реди само така, а обикновените дъски само на редове.
 *  - вид „herringbone“ в данните или „рибена кост“ / „spina“ / „herringbone“ в текста → рибена кост;
 *  - „шеврон“ / „chevron“ / „унгарска“ / „френска елха“ в текста → шеврон (и когато видът е „herringbone“);
 *  - готова подредба в данните (layingPattern) има предимство.
 */
export function patternsOf(kind: string | null | undefined, layingPattern: string | null | undefined, ...texts: (string | null | undefined)[]): FloorPattern[] {
  if (layingPattern === "straight" || layingPattern === "herringbone" || layingPattern === "chevron") return [layingPattern];
  const text = texts.filter(Boolean).join(" · ");
  if (/шеврон|chevron|унгарска\s+(?:рибена\s+кост|елха)|френска\s+елха/iu.test(text)) return ["chevron"];
  if (kind === "herringbone" || /рибена\s+кост|herringbone|(?<![\p{L}])spina(?![\p{L}])|(?<![\p{L}])елха(?![\p{L}])/iu.test(text)) return ["herringbone"];
  return ["straight"];
}

export interface LayingInput {
  format?: { widthMm?: number; lengthMm?: number; lengthRangeMm?: [number, number] } | null;
  /** етикетът на размера и името: от тях се чете размерът, ако полето липсва */
  formatLabel?: string | null;
  name?: string | null;
  plankKind?: string | null;
  layingPattern?: string | null;
  gloss?: number | null;
  /** още текст от продукта (име на серията, описание без HTML, таблицата с характеристики): само за фаската */
  texts?: (string | null | undefined)[];
  /** размерът, измерен от мострата при изрязването на дъските (floors.json) */
  atlas?: { widthMm?: number; lengthMm?: number };
}

const positive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/**
 * Всичко за реденето на един под. Размерът: полето за размер → текстът на етикета и името → размерът от мострата
 * → обичайният (DEFAULT_PLANK, отбелязва се в assumedSize, за да го каже инструментът).
 */
export function floorLaying(input: LayingInput): FloorLaying {
  const parsed = { ...parseDimensions(input.name), ...parseDimensions(input.formatLabel) };
  let widthMm = positive(input.format?.widthMm) ? input.format.widthMm : parsed.widthMm;
  let lengthMm = positive(input.format?.lengthMm) ? input.format.lengthMm : parsed.lengthMm;
  let assumedSize: FloorLaying["assumedSize"];
  if (!positive(widthMm) || !positive(lengthMm)) {
    if (positive(input.atlas?.widthMm) && positive(input.atlas?.lengthMm)) {
      widthMm = widthMm ?? input.atlas.widthMm;
      lengthMm = lengthMm ?? input.atlas.lengthMm;
      assumedSize = "atlas";
    } else {
      widthMm = widthMm ?? DEFAULT_PLANK.widthMm;
      lengthMm = lengthMm ?? DEFAULT_PLANK.lengthMm;
      assumedSize = "default";
    }
  }
  // сбъркани места в данните (ширината е по-голяма от дължината): дългата страна е дължината
  if (widthMm > lengthMm) [widthMm, lengthMm] = [lengthMm, widthMm];
  const range = input.format?.lengthRangeMm;
  const lengthRangeMm = range && positive(range[0]) && positive(range[1]) && range[1] > range[0] ? ([range[0], range[1]] as [number, number]) : undefined;
  if (lengthRangeMm && !positive(input.format?.lengthMm) && !parsed.lengthMm) lengthMm = (lengthRangeMm[0] + lengthRangeMm[1]) / 2;
  // името на самия вариант има предимство пред общия текст на серията (в една серия може да има и дъски с фаска,
  // и без; и дъски, и рибена кост): подредбата се чете само от варианта, фаската първо от него
  const own = bevelOf(input.name, input.formatLabel);
  const bevel = own.sides ? own : bevelOf(...(input.texts ?? []));
  const g = input.gloss;
  const gloss = typeof g === "number" && Number.isFinite(g) ? Math.min(1, Math.max(0, g)) : DEFAULT_GLOSS;
  return { widthMm, lengthMm, lengthRangeMm, assumedSize, bevel, patterns: patternsOf(input.plankKind, input.layingPattern, input.name), gloss };
}

/** HTML → текст (за описанието на продукта) */
export const plainText = (html: string | null | undefined) => (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/* ───────────────────────── подредбата (същото смята шейдърът) ───────────────────────── */

const fract = (v: number) => v - Math.floor(v);
/** Същият „случаен“ брой 0..1 като в шейдъра (за проверка на свойствата; стойностите на видеокартата може да се различават в последните знаци) */
export function hash2(x: number, y: number, seed: number): number {
  return fract(Math.sin(x * 127.1 + y * 311.7 + seed * 17.13) * 43758.5453);
}

export interface PlankHit {
  /** кой ред/колона и коя дъска в него; kind: 0 = по дължина на шарката, 1 = напречната дъска при рибена кост */
  id: [number, number, number];
  /** мястото в дъската: по дължината ѝ и напречно, мм */
  along: number;
  across: number;
  /** дължината на тази дъска, мм */
  length: number;
  /** разстоянието до най-близката челна фуга, мм */
  end: number;
}

/** Параметрите на редовете: средна дължина и колко „играят“ челните фуги (0 при еднакви дъски) */
export function straightParams(laying: Pick<FloorLaying, "lengthMm" | "lengthRangeMm">): { cell: number; jitter: number } {
  const r = laying.lengthRangeMm;
  if (!r) return { cell: laying.lengthMm, jitter: 0 };
  const cell = (r[0] + r[1]) / 2;
  // всяка от двете челни фуги на дъската се мести с ±jitter → дължината е cell ± 2·jitter: от най-късата до най-дългата
  return { cell, jitter: Math.min(r[1] - r[0], cell * 0.9) / 4 };
}

/** Отместването на реда (част от дължината): златното сечение + малко случайност → съседните редове се разминават с ≥ MIN_STAGGER */
export function rowOffset(row: number, seed: number): number {
  return fract(row * 0.618034 + hash2(row, 3.1, seed) * 0.2);
}

/** Редове: дъските са една след друга по x, редовете са по y */
export function straightPlank(x: number, y: number, width: number, cell: number, jitter: number, seed: number): PlankHit {
  const row = Math.floor(y / width);
  const u = x + rowOffset(row, seed) * cell;
  const edge = (k: number) => k * cell + (hash2(row, k + 0.5, seed) - 0.5) * 2 * jitter;
  let k = Math.floor(u / cell);
  if (u < edge(k)) k--;
  else if (u >= edge(k + 1)) k++;
  const a = edge(k), b = edge(k + 1);
  return { id: [row, k, 0], along: u - a, across: y - row * width, length: b - a, end: Math.min(u - a, b - u) };
}

/**
 * Рибена кост: дъски width × length под прав ъгъл една спрямо друга. Решетката се повтаря с отместванията
 * a = (W, W) и b = (L, −L); основната клетка е една „лежаща“ дъска [0, L) × [0, W) и една „изправена“
 * [L, L + W) × [W − L, W). Работи за всяко отношение дължина ÷ ширина.
 */
export function herringbonePlank(x: number, y: number, width: number, length: number): PlankHit | null {
  // j е между две съседни стойности; за всяко j редът i на лежащата дъска идва от y, а на изправената от x
  const j0 = Math.floor((x - y) / (2 * length));
  for (let dj = -1; dj <= 1; dj++) {
    const j = j0 + dj;
    const i = Math.floor((y + j * length) / width);
    const qx = x - i * width - j * length, qy = y - i * width + j * length;
    if (qx >= 0 && qx < length && qy >= 0 && qy < width) return { id: [i, j, 0], along: qx, across: qy, length, end: Math.min(qx, length - qx) };
    const k = Math.floor((x - j * length - length) / width);
    const rx = x - k * width - j * length, ry = y - k * width + j * length;
    if (rx >= length && rx < length + width && ry >= width - length && ry < width) {
      const along = ry - (width - length);
      return { id: [k, j, 1], along, across: rx - length, length, end: Math.min(along, length - along) };
    }
  }
  return null;
}

/**
 * Шеврон: колони, в които дъските са наклонени под CHEVRON_DEG, огледално в съседните колони; челата са срязани
 * по линията между колоните. Широчината на колоната е length × cos(ъгъла), така че дългият ръб на дъската е length.
 */
export function chevronPlank(x: number, y: number, width: number, length: number, deg = CHEVRON_DEG): PlankHit {
  const a = (deg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const column = length * cos, pitch = width / cos;
  const col = Math.floor(x / column);
  const xl = x - col * column;
  const xm = col % 2 === 0 ? xl : column - xl;
  const t = y - xm * (sin / cos);
  const row = Math.floor(t / pitch);
  return { id: [row, col, 0], along: xm * cos + (t - row * pitch) * sin + xm * sin * (sin / cos), across: (t - row * pitch) * cos, length, end: Math.min(xl, column - xl) };
}

/** Коя дъска е в точката (мм върху пода) при дадена подредба */
export function plankAt(pattern: FloorPattern, laying: Pick<FloorLaying, "widthMm" | "lengthMm" | "lengthRangeMm">, x: number, y: number, seed = 1): PlankHit | null {
  if (pattern === "herringbone") {
    // зигзагът върви по оста x на пода: решетката е завъртяна на 45°
    const s = Math.SQRT1_2;
    return herringbonePlank((x - y) * s, (x + y) * s, laying.widthMm, laying.lengthMm);
  }
  if (pattern === "chevron") return chevronPlank(x, y, laying.widthMm, laying.lengthMm);
  const { cell, jitter } = straightParams(laying);
  return straightPlank(x, y, laying.widthMm, cell, jitter, seed);
}
