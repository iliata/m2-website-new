/**
 * Чисти функции, които превръщат суровите данни от стария сайт в характеристики с фиксирани стойности
 * (решения 2–5, Фаза 2). Нищо не се измисля: без източник → undefined.
 */
import type { Durability, Fact, Format, Material, Moisture, PlankKind } from "./types";

/* ───────── числа и размери ───────── */

const num = (s: string) => Number(s.replace(",", "."));

/** „8 mm“ → [8]; „5mm+1mm“ → [6] (дъска + подложка); „4mm, 6mm“ → [4, 6] */
export function parseThicknessMm(raw: string | undefined): number[] {
  if (!raw) return [];
  return raw
    .split(/[,;]/)
    .map((part) => {
      const nums = [...part.matchAll(/(\d+(?:[.,]\d+)?)\s*mm/gi)].map((m) => num(m[1]));
      if (!nums.length) return NaN;
      return Math.round(nums.reduce((a, b) => a + b, 0) * 100) / 100;
    })
    .filter((n) => Number.isFinite(n) && n > 0);
}

const mm = (raw: string | undefined) => {
  const m = raw?.match(/^(\d+(?:[.,]\d+)?)\s*mm$/i);
  return m ? num(m[1]) : undefined;
};

/** Категорията „Плочки - гранитогрес и фаянс“ (Баня): размерът в името е в сантиметри (преглед В2) */
export const TILE_CATEGORY = "cat-106";

/** Плочка ли е: в категорията на плочките (и чрез listedIn) или „Тип: Плочки“ (плочките в „Разпродажба“) */
export function isTileProduct(p: { categoryId: string; listedIn?: string[]; attributes: Record<string, string> }): boolean {
  return p.categoryId === TILE_CATEGORY || !!p.listedIn?.includes(TILE_CATEGORY) || /^плочки/i.test(p.attributes["Тип"]?.trim() ?? "");
}

/**
 * Размерът от таблицата (Дължина, Ширина, Дебелина); ако липсва — от името във вида
 * „ширина/дължина[-дължина][/дебелина]“ (120/450-1800/15, 190/1900).
 * `nameUnit`: в какво са числата в името. Подовете и стените пишат мм; плочките — см („60/120“ = 60 × 120 см).
 * Дебелината винаги е в мм.
 */
export function formatFrom(name: string, attrs: Record<string, string>, nameUnit: "mm" | "cm" = "mm"): Format {
  const f: Format = {};
  const length = mm(attrs["Дължина"]);
  const width = mm(attrs["Ширина"]);
  if (length) f.lengthMm = length;
  if (width) f.widthMm = width;

  const fromName = name.match(/(?:^|\s)(\d{2,4})\/(\d{2,4})(?:-(\d{3,4}))?(?:\/(\d{1,2}(?:[.,]\d)?)(?:mm)?)?(?=\s|$|-)/i);
  if (fromName && !f.widthMm && !f.lengthMm) {
    const [, w, l1, l2, t] = fromName;
    const k = nameUnit === "cm" ? 10 : 1;
    const side = (s: string) => num(s) * k;
    // обикновено „ширина/дължина“, но някои (Skema Yles) пишат „дължина/ширина“: ширината е по-малката страна
    if (!l2 && num(w) > num(l1)) {
      f.widthMm = side(l1);
      f.lengthMm = side(w);
    } else {
      f.widthMm = side(w);
      if (l2) f.lengthRangeMm = [side(l1), side(l2)];
      else f.lengthMm = side(l1);
    }
    if (t && !attrs["Дебелина"]) f.thicknessMm = [num(t)];
  }
  // ESCO и др.: „дебелина[/горен слой] x ширина[-ширина] x дължина“ (14/3x100x600, 20x120x600, 20x185)
  const txw = name.match(/(?:^|\s)(\d{2})(?:\/\d{1,2})?x(\d{2,3})(?:-\d{2,3})?(?:x(\d{3,4}))?(?=\s|$)/i);
  if (txw && !f.widthMm && !f.lengthMm) {
    const [, t, w, l] = txw;
    f.widthMm = num(w);
    if (l) f.lengthMm = num(l);
    if (!attrs["Дебелина"]) f.thicknessMm = [num(t)];
  }
  const thick = parseThicknessMm(attrs["Дебелина"] ?? attrs["Обща дебелина"]);
  if (thick.length) f.thicknessMm = thick;
  return f;
}

/* ───────── издръжливост (решение 2) ───────── */

const DURABILITY_ORDER: Durability[] = ["bedroom", "home", "family", "commercial"];

/** Клас по EN 685 (21–23, 31–34, 41–43) → ниво */
function fromEnClass(c: number): Durability | undefined {
  if (c >= 21 && c <= 23) return "bedroom";
  if (c === 31) return "home";
  if (c === 32) return "family";
  if (c >= 33 && c <= 43) return "commercial";
  return undefined;
}
/** Клас AC (EN 13329) → ниво */
function fromAc(n: number): Durability | undefined {
  if (n <= 2) return "bedroom";
  if (n === 3) return "home";
  if (n === 4) return "family";
  return "commercial";
}

export function durabilityFrom(attrs: Record<string, string>): Fact<Durability> | undefined {
  const raw = [attrs["Клас"], attrs["Клас на износоустойчивост"]].filter(Boolean).join(" ");
  if (!raw) return undefined;
  const classes = [...raw.replace(/AC\d/gi, " ").matchAll(/\b([234]\d)\b/g)].map((m) => Number(m[1]));
  const acs = [...raw.matchAll(/AC(\d)/gi)].map((m) => Number(m[1]));
  const levels = [...classes.map(fromEnClass), ...acs.map(fromAc)].filter((x): x is Durability => !!x);
  if (!levels.length) return undefined;
  const best = levels.reduce((a, b) => (DURABILITY_ORDER.indexOf(b) > DURABILITY_ORDER.indexOf(a) ? b : a));
  const maxClass = classes.length ? Math.max(...classes) : undefined;
  const maxAc = acs.length ? Math.max(...acs) : undefined;
  const note = [maxClass ? `клас ${maxClass}` : null, maxAc ? `AC${maxAc}` : null].filter(Boolean).join(" · ");
  return { value: best, source: "table", confident: true, note };
}

/* ───────── материал (по категорията на стария сайт) ───────── */

/** Категория на стария сайт → материал. Подкатегориите са изброени изрично. */
export const CATEGORY_MATERIAL: Record<string, Material> = {
  "cat-38": "laminate",
  "cat-47": "parquet",
  "cat-44": "parquet",
  "cat-46": "parquet",
  "cat-73": "parquet",
  "cat-401": "hybrid",
  "cat-49": "vinyl",
  "cat-267": "pvc",
  "cat-436": "linoleum",
  "cat-51": "carpet",
  "cat-286": "carpet",
  "cat-269": "carpet",
  "cat-328": "carpet",
  "cat-282": "sport",
  "cat-281": "sport",
  "cat-283": "sport",
  "cat-329": "turf",
  "cat-65": "decking",
  "cat-66": "decking",
  "cat-333": "underlay",
  "cat-334": "skirting",
  "cat-402": "profile",
  "cat-62": "wall-panel",
  "cat-63": "wall-panel",
  "cat-439": "wall-3d",
  "cat-300": "wall-pvc",
  "cat-271": "tool",
};

/** Ключови думи в началото на името (за продукти само в „Разпродажба“/„Промоции“) */
const NAME_MATERIAL: [RegExp, Material][] = [
  [/^МОКЕТ/i, "carpet"],
  [/^ЛАМИНАТ/i, "laminate"],
  [/^(ТРИСЛОЕН |ДВУСЛОЕН |МНОГОСЛОЕН )?ПАРКЕТ/i, "parquet"],
  [/^(LVT|SPC)\b/i, "vinyl"],
  [/^PVC СПОРТНА/i, "sport"],
  [/^PVC/i, "pvc"],
  [/^ЛИНОЛЕУМ/i, "linoleum"],
  [/^ДЕКИНГ/i, "decking"],
  [/^ИЗКУСТВЕНА ТРЕВА/i, "turf"],
  [/^ПЕРВАЗ/i, "skirting"],
  [/^(ЛАЙСНА|ПРОФИЛ)/i, "profile"],
  [/^ПОДЛОЖКА/i, "underlay"],
  [/^КАУЧУК/i, "sport"],
];

/** Полето „Тип“ от таблицата на стария сайт → материал */
const TYPE_MATERIAL: [RegExp, Material][] = [
  [/^ламинат/i, "laminate"],
  [/паркет/i, "parquet"],
  [/^(LVT|SPC)/i, "vinyl"],
  [/^мокет/i, "carpet"],
  [/спортна|каучук/i, "sport"],
  [/^PVC настилка/i, "pvc"],
  [/^стенна PVC/i, "wall-pvc"],
  [/^плочки/i, "ceramic"],
];

/**
 * `categoryIds` — първо листовата категория, после останалите, в които продуктът е изброен.
 * Ред: категория → поле „Тип“ → началото на името.
 */
export function materialFrom(categoryIds: string[], name: string, type?: string): Fact<Material> | undefined {
  for (const id of categoryIds) {
    const m = CATEGORY_MATERIAL[id];
    if (m) return { value: m, source: "category", confident: true };
  }
  const byType = type ? TYPE_MATERIAL.find(([re]) => re.test(type.trim())) : undefined;
  if (byType) return { value: byType[1], source: "table", confident: true };
  const byName = NAME_MATERIAL.find(([re]) => re.test(name.trim()));
  if (byName) return { value: byName[1], source: "name", confident: true };
  return undefined;
}

/* ───────── влага (решение 3) ───────── */

const WATER_WORDS = /\b(AQUA|HYDRO|HIDRO|WATER(?:PROOF|RESIST)?|AQUASTOP|WR)\b/i;

export function moistureFrom(material: Material | undefined, name: string): Fact<Moisture> | undefined {
  if (!material) return undefined;
  // решение 3: „баня“ само за SPC (по името) и декинг; обикновеният винил (LVT), тревата и др. — само ако го казват данните (AI)
  if (material === "decking") return { value: "bathroom", source: "category", confident: true };
  if (material === "vinyl") {
    return /(?:^|[^a-z])SPC(?:[^a-z]|$)/i.test(name) ? { value: "bathroom", source: "name", confident: true } : undefined;
  }
  if (material === "laminate" || material === "hybrid") {
    if (WATER_WORDS.test(name)) return { value: "kitchen", source: "name", confident: true };
    return { value: "none", source: "category", confident: true };
  }
  if (material === "parquet") {
    if (WATER_WORDS.test(name)) return { value: "kitchen", source: "name", confident: true };
    return { value: "none", source: "category", confident: true };
  }
  return undefined;
}

/* ───────── вид: тясна / широка / рибена кост / плочка ───────── */

const PLANK_MATERIALS: Material[] = ["laminate", "parquet", "hybrid", "vinyl", "decking", "wall-panel", "wall-3d"];

export function plankKindFrom(attrs: Record<string, string>, format: Format, material: Material | undefined): Fact<PlankKind> | undefined {
  const laying = attrs["Тип на редене"] ?? "";
  if (/рибена кост|chevron|шеврон/i.test(laying)) return { value: "herringbone", source: "table", confident: true, note: laying };
  if (/плочка/i.test(attrs["Формат"] ?? "")) return { value: "tile", source: "table", confident: true };
  if (!material || !PLANK_MATERIALS.includes(material)) return undefined;
  const { lengthMm, widthMm } = format;
  if (lengthMm && widthMm) {
    const ratio = Math.max(lengthMm, widthMm) / Math.min(lengthMm, widthMm);
    if (ratio < 2.6) return { value: "tile", source: "table", confident: true };
  }
  if (/^[23]S$/i.test(attrs["Вид на дъската"] ?? "")) return { value: "narrow", source: "table", confident: true, note: attrs["Вид на дъската"] };
  if (widthMm) return { value: widthMm >= 180 ? "wide" : "narrow", source: "table", confident: true, note: `${widthMm} мм` };
  return undefined;
}

/* ───────── марка ───────── */

const BRAND_FIX: Record<string, string> = {
  berryalloc: "Berry Alloc",
  kahrs: "Kährs",
  "d.r.e": "DRE",
  "itc-carpets": "ITC",
  "grabo 1905": "Grabo",
  "fnneuhofer holz": "FN Neuhofer",
};

export function brandName(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  const clean = raw
    .replace(/[®™]/g, "")
    .replace(/\b(NV|Ltd|GmbH|S\.?p\.?A\.?|Laminate Flooring|Flooring|Floors)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return BRAND_FIX[clean.toLowerCase()] ?? clean;
}

/* ───────── име на цвета ───────── */

/** Думи за вид продукт и технически означения, които не са част от името на цвета */
const NOISE = new Set(
  [
    "ДЕКИНГ", "МОКЕТ", "ЛАМИНАТ", "ПАРКЕТ", "ТРИСЛОЕН", "ДВУСЛОЕН", "МНОГОСЛОЕН", "LVT", "SPC", "WPC", "PVC", "НАСТИЛКА",
    "СТЕНЕН", "СТЕННИ", "СТЕННА", "АКУСТИЧЕН", "АКУСТИЧНИ", "ПАНЕЛ", "ПАНЕЛИ", "ЗА", "СТЕНА", "WALL", "PANEL", "MDF", "ПЛОЧИ", "TILES", "PLANKS", "CLICK",
    "2V", "4V", "1S", "2S", "3S", "MICRO", "MINI",
    // вид продукт при спортните и каучуковите настилки — не е цвят
    "СПОРТНА", "СПОРТНИ", "КАУЧУКОВА", "КАУЧУКОВИ", "КАУЧУК", "PVC-СПОРТНА",
    // фирмата майка на ITC в някои имена („BALTA/ ITC APOLLO 098“)
    "BALTA",
  ].map((w) => w.toLowerCase()),
);

const stripAccents = (w: string) => w.normalize("NFD").replace(/\p{M}/gu, "");

/** Кирилски букви, които изглеждат като латински („ОАК“ в латинско име) */
const LOOKALIKE: Record<string, string> = { А: "A", В: "B", Е: "E", К: "K", М: "M", Н: "H", О: "O", Р: "P", С: "C", Т: "T", Х: "X" };
const latinLookalike = (w: string) => ([...w.toUpperCase()].every((ch) => LOOKALIKE[ch]) ? [...w.toUpperCase()].map((ch) => LOOKALIKE[ch]).join("") : w);

const titleCase = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

/**
 * Името на цвета от пълното име: маха марката, колекцията, вида продукт, фаската, размерите и кодовете.
 * „SKEMA LUMBERTECH VARNISH 270 2V ROVERE CONERO 1443“ → „Rovere Conero“. null, ако не остане нищо.
 */
export function colorNameFrom(name: string, brand: string | null, collection: string | null): string | null {
  const drop = new Set<string>(NOISE);
  for (const s of [brand, collection]) {
    const low = s?.toLowerCase().replace(/[®™]/g, "") ?? "";
    // думите и с тирето (K-Uno), и разделени (k, uno)
    low.split(/[\s+]+/).filter(Boolean).forEach((w) => drop.add(w));
    low.split(/[\s\-+]+/).filter(Boolean).forEach((w) => drop.add(w));
  }
  // марката понякога е изписана слято/разделено (BerryAlloc ↔ BERRY ALLOC, Kährs ↔ KAHRS)
  if (brand) {
    const b = brand.toLowerCase();
    drop.add(b.replace(/\s+/g, ""));
    drop.add(stripAccents(b));
  }
  const tokens = name
    .replace(/[®™]/g, "")
    .split(/\s+/)
    .map((w) => w.replace(/^[-+/,.]+|[-+/,.]+$/g, ""))
    .filter(Boolean);
  const kept = tokens.filter((w) => !drop.has(w.toLowerCase()) && !drop.has(stripAccents(w.toLowerCase())));
  // размери, дебелини и кодове: всичко с цифра (1443, 8mm, 190/1900, JUM00430APL, B7811)
  // в латинско име кирилска дума от „двойници“ (ОАК) е грешка при въвеждането → латиница
  const latinName = kept.some((x) => /[a-z]/i.test(x));
  const words = kept.filter((w) => !/\d/.test(w)).map((w) => (latinName ? latinLookalike(w) : w));
  if (words.length) return words.map(titleCase).join(" ");
  // при мокетите цветът е номер („APOLLO 198“): последният останал код
  const code = kept.at(-1);
  return code && /^\d{2,4}$/.test(code) ? code : null;
}
