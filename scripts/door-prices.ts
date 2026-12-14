/**
 * Внасяне на ценовите отчети за вратите (Markdown) в данните на конфигуратора.
 *
 *   npx tsx scripts/door-prices.ts --markup <коефициент> [папка с отчетите]
 *
 * `--markup` е надценката върху нетната цена, потвърдена от собственика. Тя е търговска тайна: не се записва в
 * хранилището и не влиза в сборката (от нея и от крайната цена се вади нетната). ДДС е 20 %.
 *
 * Чете отчетите от `D:/dev-cache/door-configurator-reference/prices` (или подадената папка) и записва САМО в
 * `.door-data/` (извън git):
 *   - `baranski-net.json`   наборът с нетните цени на доставчика и надценката; никога не се качва;
 *   - `public.json`         същият набор с КРАЙНИ цени (нето × надценка × ДДС), без кодове; само той влиза в сборката;
 *   - `prices-report.md`    отчет по колекции: модели, с цена и без цена, наследени раздели, ненадеждни редове,
 *                            проверка на сборовете от отчетите (със същата формула).
 *
 * В този файл няма нито една цена: всяка сума се чете от отчетите при пускане. Ред, който отчетът означава като
 * ненадежден (⚠, n/a, unreliable, provisional) или който не може да се разчете, не получава цена и на сайта излиза
 * „цена при запитване“. Нищо не се отгатва.
 */
import { normalizeDoorName } from "../lib/doors/catalog-match";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { validateDataset } from "../lib/doors/dataset";
import { choose, initialState, setWall } from "../lib/doors/engine";
import { priceSummary } from "../lib/doors/pricing";
import { paramIds, type Cond, type DoorDataset, type DoorOption, type DoorState, type ParamId, type PriceLineId, type PriceRow, type Rule } from "../lib/doors/types";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const markupAt = args.indexOf("--markup");
const markup = markupAt >= 0 ? Number(args[markupAt + 1]) : NaN;
if (!(markup >= 1 && markup < 5)) {
  console.error("Подайте надценката: npx tsx scripts/door-prices.ts --markup <коефициент> [папка с отчетите]");
  process.exit(1);
}
const DIR = args.filter((a, i) => i !== markupAt && i !== markupAt + 1)[0] ?? "D:/dev-cache/door-configurator-reference/prices";
const OUT = path.join(ROOT, ".door-data");
/** Потвърдената от собственика формула: крайна цена = нето × надценка × (1 + ДДС) */
const COEFFICIENT = markup;
const VAT = 0.2;
// предпазител: без надценка или без ДДС не се прави набор за сайта (крайната цена би излязла нетна)
if (!(VAT > 0 && VAT < 1) || !(COEFFICIENT * (1 + VAT) > 1)) {
  console.error("Внасянето спира: липсва надценката или ДДС.");
  process.exit(1);
}
const FACTOR = (COEFFICIENT * (1 + VAT)).toFixed(2).replace(".", ",");

/* ───────────────────────── четене на Markdown ───────────────────────── */

interface Table {
  head: string[];
  rows: string[][];
}
interface Section {
  title: string;
  text: string;
  tables: Table[];
}
interface Doc {
  file: string;
  sections: Section[];
}

function readDoc(file: string): Doc {
  const sections: Section[] = [{ title: "", text: "", tables: [] }];
  let table: Table | null = null;
  for (const line of readFileSync(path.join(DIR, file), "utf8").split(/\r?\n/)) {
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      sections.push({ title: heading[2].trim(), text: "", tables: [] });
      table = null;
      continue;
    }
    const sec = sections[sections.length - 1];
    sec.text += `${line}\n`;
    if (line.startsWith("|")) {
      const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim().replace(/\*\*/g, ""));
      if (!table) {
        table = { head: cells, rows: [] };
        sec.tables.push(table);
      } else if (!cells.every((c) => /^:?-+:?$/.test(c))) table.rows.push(cells);
    } else table = null;
  }
  return { file, sections };
}

const section = (doc: Doc, start: RegExp): Section | undefined => doc.sections.find((s) => start.test(s.title));
const sectionsOf = (doc: Doc, start: RegExp): Section[] => doc.sections.filter((s) => start.test(s.title));

/** Всички суми в евро в текста, по реда им: „€ 1 234,56“ → 1234.56 */
const euros = (text: string): number[] => [...text.matchAll(/€\s?(\d[\d\u00a0 ]*,\d\d)/g)].map((m) => Number(m[1].replace(/[\u00a0 ]/g, "").replace(",", ".")));
/** Доплащанията със знак: „+€ 26,67“, „−€ 66,66“ */
const diffs = (text: string): number[] => [...text.matchAll(/([+−-])€\s?(\d[\d\u00a0 ]*,\d\d)/g)].map((m) => (m[1] === "+" ? 1 : -1) * Number(m[2].replace(/[\u00a0 ]/g, "").replace(",", ".")));
/** Редът е означен като ненадежден или непрочетен */
const shaky = (text: string): boolean => /⚠|\bn\/a\b|unreliable|provisional|not verified|not recorded|€ 0 shown|confirm\b/i.test(text);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const r2 = (n: number) => Math.round(n * 100) / 100;

/* ───────────────────────── отчетът ───────────────────────── */

interface CollectionReport {
  id: string;
  label: string;
  line: "Optimo" | "Premium";
  file: string;
  models: number;
  priced: number;
  unpricedModels: string[];
  inherited: string[];
  own: string[];
  unreliable: string[];
  unparsed: string[];
  checks: string[];
}
const reports: CollectionReport[] = [];
const general: string[] = [];

/* ───────────────────────── описът на колекциите ───────────────────────── */

type Line = "Optimo" | "Premium";
interface Col {
  id: string;
  name: string;
  line: Line;
  file: string;
  models: string[];
  /** кои отваряния има: swing, wall, cassette, magic; за двукрила: dswing, dwall, dcassette */
  has: Record<string, boolean>;
  /** само тези модели могат да са плъзгащи / Magic (празно → всички) */
  slidingOnly: string[];
  magicOnly: string[];
  rebates: string[];
}

const REBATE_ID: [RegExp, string][] = [
  [/Discreet inwards/i, "discreet-in"],
  [/Discreet outside/i, "discreet-out"],
  [/Gap-free/i, "flush"],
  [/Reversible/i, "reversible"],
  [/Rebated/i, "rebated"],
  [/^Glass$/i, "glass"],
];

function readInventory(): Col[] {
  const doc = readDoc("collections-inventory.md");
  const cols: Col[] = [];
  // входни врати няма да има на сайта (DECISIONS.md № 141): файловете *-Exterior.md не се внасят, дори да са в папката
  const files = readdirSync(DIR).filter((f) => !/-exterior\.md$/i.test(f));
  for (const [line, title] of [["Optimo", /^A1\./], ["Premium", /^B1\./]] as const) {
    const t = section(doc, title)?.tables[0];
    if (!t) throw new Error(`Описът няма таблица ${title}`);
    for (const r of t.rows) {
      const name = r[0];
      const file = files.find((f) => f.toUpperCase() === `${name}-${line.toUpperCase()}.MD`) ?? (name === "GRAND" ? "GRAND-part-2.md" : "");
      const yes = (cell: string) => !/^[–-]/.test(cell);
      const only = (cell: string) => (/only/.test(cell) ? cell.split("only")[0].split(",").map((m) => m.trim()).filter(Boolean) : []);
      cols.push({
        id: slug(`${line === "Premium" ? "premium-" : ""}${name}`),
        name,
        line,
        file,
        models: r[1].split(",").map((m) => m.trim()),
        has: { swing: yes(r[2]), wall: yes(r[3]), cassette: yes(r[4]), magic: yes(r[5]), dswing: yes(r[6]), dwall: yes(r[7]), dcassette: yes(r[8]) },
        slidingOnly: only(r[3]),
        magicOnly: only(r[5]),
        rebates: [],
      });
    }
  }
  for (const title of [/^A2\./, /^B2\./]) {
    for (const r of section(doc, title)?.tables[0]?.rows ?? []) {
      if (/double-swing/i.test(r[0])) continue;
      const line: Line = title.source.includes("A2") ? "Optimo" : "Premium";
      const ids = REBATE_ID.filter(([re]) => r[1].split(/\s*\(/)[0].split(",").some((x) => re.test(x.trim()))).map(([, id]) => id);
      for (const c of cols) if (c.line === line && new RegExp(`\\b${c.name}\\b`).test(r[0])) c.rebates = ids;
    }
  }
  // „Follow-up 2“: моделите и колекциите, които порталът крие, не се продават
  return cols
    .filter((c) => !HIDDEN_COLLECTIONS.includes(c.name))
    .map((c) => {
      const hidden = HIDDEN_MODELS[`${c.line} ${c.name}`];
      if (!hidden) return c;
      const keep = (m: string) => !hidden.test(m);
      return { ...c, models: c.models.filter(keep), slidingOnly: c.slidingOnly.filter(keep), magicOnly: c.magicOnly.filter(keep) };
    });
}
/** Скрити от портала (отчетите, „Follow-up 2“): BARCELONA B.10–B.13, VENETO G.1–G.4; VENICE няма модел 46; BOLZANO е скрита колекция */
const HIDDEN_MODELS: Record<string, RegExp> = { "Premium BARCELONA": /^B\.1[0-3]$/, "Premium VENETO": /^G\.[1-4]$/, "Premium VENICE": /^46$/ };
const HIDDEN_COLLECTIONS = ["BOLZANO"];

/* ───────────────────────── обхватите на касата ───────────────────────── */

interface Range {
  id: string;
  min: number;
  max: number;
  letter: string;
}
/** „A 75-85“, „560-580“ → обхват; схемата (o: Optimo, w: Premium дървена 47 мм, m: Premium MDF 28 мм) влиза в id */
function rangeOf(scheme: string, text: string): Range | null {
  const m = /^(?:([A-Z])\s+)?(\d{2,3})\s*-\s*(\d{2,3})/.exec(text.trim());
  return m ? { id: `${scheme}-${m[2]}`, min: Number(m[2]), max: Number(m[3]), letter: m[1] ?? "" } : null;
}

/* ───────────────────────── сглобяване на набора ───────────────────────── */

const prices: PriceRow[] = [];
const rules: Rule[] = [];
const applies: DoorDataset["applies"] = [];
const params = {} as Record<ParamId, DoorOption[]>;
let rowN = 0;
/**
 * Порталът показва сумите закръглени до стотинка, а вътрешно ги държи като цели единици, делени на 2,25
 * (показаната сума × 2,25 е цяло число). Сума, която пасва на тази мрежа, се връща към точната си стойност:
 * така сборовете излизат като в портала, а крайната цена с потвърдената формула излиза в цели стотинки.
 * Сума, която не пасва, остава както е прочетена.
 */
let offGrid = 0;
const exact = (list: number): number => {
  const k = list * 2.25;
  if (Math.abs(k - Math.round(k)) < 0.03) return Math.round(k) / 2.25;
  offGrid++;
  return r2(list);
};
const add = (line: PriceLineId, kind: "base" | "surcharge", when: Cond[], list: number, param?: ParamId) => {
  if (!Number.isFinite(list)) return;
  prices.push({ id: `r${++rowN}`, line, kind, ...(param ? { param } : {}), when, list: Number(exact(list).toFixed(6)) });
};
const cond = (param: Cond["param"], ...ids: string[]): Cond => ({ param, in: ids });
const opt = (param: ParamId, o: DoorOption) => {
  params[param] ??= [];
  if (!params[param].some((x) => x.id === o.id)) params[param].push(o);
};
let ruleN = 0;
const rule = (param: ParamId, when: Cond[], how: { allow?: string[]; deny?: string[] }, reason: string) => rules.push({ id: `k${++ruleN}`, param, when, ...how, reason });

const GLASS: [RegExp, string, string][] = [
  [/sandblast|apl\.|appliqu|FRAME|SZPROS/i, "", ""], // с пясъкоструен мотив: по-долу, по цвят
  [/chamfer|bevel|engrav/i, "decor", "Фасетирано или гравирано"],
  [/DECORMAT/i, "decormat", "Матирано (Decormat)"],
  [/GRAPHITE/i, "graphite", "Графит"],
  [/black/i, "black", "Черно"],
  [/MOLE|milk/i, "milk", "Млечно"],
  [/colourless|clear|HARD\.?$/i, "clear", "Безцветно"],
];
/** Едно име на стъкло от отчета → опции на `glass` (едно име често изброява две: „colourless / free MOLE“) */
function glassIds(choice: string): string[] {
  const out: string[] = [];
  for (const part of choice.split(/\s*\/\s*|\s+or\s+|;\s*/)) {
    const motif = GLASS[0][0].test(part);
    const found = GLASS.slice(1).find(([re]) => re.test(part));
    if (!found) continue;
    const id = motif ? `${found[1]}-motif` : found[1];
    opt("glass", { id, label: motif ? `${found[2]} с пясъкоструен мотив` : found[2] });
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

const cols = readInventory();
const lineIds = (line: Line) => cols.filter((c) => c.line === line).map((c) => c.id);
const modelId = (c: Col, model: string) => slug(`${c.line === "Premium" ? "premium-" : ""}${c.name}-${model.replace(/\./g, "")}`);

/* каталогът на сайта: връзката към страницата на колекцията и описанията на моделите */
interface CatalogSeries {
  slug: string;
  brand: string;
  collection?: string;
  description: string;
  variants: { id: string }[];
}
const catalog = (JSON.parse(readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")) as { series: CatalogSeries[] }).series;
function catalogOf(c: Col): { series?: CatalogSeries; hints: Map<string, string> } {
  // същите правила като на продуктовата страница (lib/doors/catalog-match.ts)
  const series = catalog.find((s) => normalizeDoorName(s.brand ?? "") === normalizeDoorName(`Baranski ${c.line}`) && normalizeDoorName(s.collection ?? "") === normalizeDoorName(c.name));
  const hints = new Map<string, string>();
  const at = series ? series.description.indexOf("МОДЕЛИ В КОЛЕКЦИЯТА") : -1;
  if (series && at >= 0) for (const m of series.description.slice(at).matchAll(/<li><strong>([^<:]+):?<\/strong>:?\s*([^<]*)<\/li>/g)) hints.set(m[1].trim().split(/\s+/).pop()!.toUpperCase(), m[2].trim());
  return { series, hints };
}

/* ── постоянните опции ── */
for (const [id, label] of [["single", "Еднокрила"], ["double", "Двукрила"]]) opt("leafCount", { id, label });
opt("construction", { id: "swing", label: "Отваряема, на панти" });
opt("construction", { id: "slide-wall", label: "Плъзгаща по стената" });
opt("construction", { id: "slide-cassette", label: "Плъзгаща в стената", hint: "влиза в касета в стената", group: "cassette" });
opt("construction", { id: "slide-magic", label: "Плъзгаща Magic", hint: "по стената, със скрит механизъм" });
for (const [id, label] of [["one", "Един цвят"], ["two", "Два цвята"]]) opt("colourMode", { id, label, ...(id === "two" ? { hint: "един отвън, друг отвътре" } : {}) });
for (const w of [60, 70, 80, 90, 100]) opt("width", { id: String(w), label: `${w} см` });
for (const w of [40, 50, 60, 70, 80, 90, 100]) opt("passiveWidth", { id: String(w), label: `${w} см` });
opt("height", { id: "standard", label: "Стандартна" });
for (const cm of [2, 4, 6]) opt("height", { id: `minus${cm}`, label: `Скъсена с ${cm} см` });
for (const [id, label] of [["left", "Лява"], ["right", "Дясна"]]) opt("side", { id, label });
opt("rebate", { id: "rebated", label: "С фалц", mfrLabel: "Rebated" });
opt("rebate", { id: "flush", label: "Без фалц", mfrLabel: "Gap-free" });
opt("rebate", { id: "reversible", label: "Без фалц, обръщаема", hint: "отваря се и навътре, и навън според монтажа", mfrLabel: "Reversible" });
opt("rebate", { id: "discreet-in", label: "Скрита каса, отваряне навътре", hint: "крилото е в една равнина със стената", mfrLabel: "Discreet inwards 90°" });
opt("rebate", { id: "discreet-out", label: "Скрита каса, отваряне навън", hint: "крилото е в една равнина със стената", mfrLabel: "Discreet outside 180°" });
opt("rebate", { id: "glass", label: "Стъклено крило", mfrLabel: "Glass" });
const LOCK_FN: [string, string][] = [["none", "Без заключване"], ["key", "С ключ"], ["cylinder", "Със секретен патрон"], ["wc", "За баня"]];
for (const [id, label] of LOCK_FN) opt("lockFunction", { id, label });
const FINISH: [string, string][] = [["chrome", "хром"], ["black", "черна"], ["gold", "златна"], ["white", "бяла"]];
/** Комплектите обков CLASSIC Slim за стъклените врати GLASS: инокс или черен, без вариант с обикновен ключ */
const GLASS_LOCKS = LOCK_FN.filter(([fn]) => fn !== "key").map(([fn]) => `${fn}-inox`);
for (const [fn, fnLabel] of LOCK_FN) if (fn !== "key") opt("lock", { id: `${fn}-inox`, label: `${fnLabel}, инокс`, fn: fn as DoorOption["fn"], group: "inox", mfrLabel: "CLASSIC Slim" });
for (const [fn, fnLabel] of LOCK_FN) for (const [f, fLabel] of FINISH) opt("lock", { id: `${fn}-${f}`, label: `${fnLabel}, ${fLabel}`, fn: fn as DoorOption["fn"], group: f });
opt("hinges", { id: "std3", label: "Стандартни, 3 броя" });
opt("hinges", { id: "hidden3d", label: "Скрити 3D, 3 броя, сиви" });
for (const n of [2, 3, 4]) opt("hinges", { id: `discreet${n}`, label: `Скрити за скрита каса, ${n} броя, сиви` });
opt("ventilation", { id: "none", label: "Без", isNone: true });
const VENT: [RegExp, string, string][] = [
  [/undercut/i, "undercut", "Вентилационен подрез"],
  [/drop seal/i, "drop-seal", "Падащ уплътнител"],
  [/shortening/i, "shorten", "Скъсяване на крилото с 1 см"],
  [/heat recovery/i, "recovery", "Процеп за рекуперация (15 мм)"],
  [/slit in glass/i, "glass-slit", "Вентилационен процеп в стъклото"],
];
for (const [, id, label] of VENT) opt("ventilation", { id, label });
opt("edge", { id: "match", label: "В цвета на крилото" });
opt("edge", { id: "black", label: "Черен" });
opt("application", { id: "double", label: "Мотив от двете страни" });
opt("application", { id: "one-side", label: "Мотив само от едната страна" });
const EXTRA: Record<string, string> = {
  lustroom: "Огледало LUSTROOM от външната страна",
  stabilisers: "Стоманени стабилизатори на крилото",
  "mirror-full-1": "Огледало по цялото крило, от едната страна",
  "mirror-full-2": "Огледало по цялото крило, от двете страни",
  "mirror-framed-1": "Огледало в рамка, от едната страна",
  "mirror-framed-2": "Огледало в рамка, от двете страни",
};
for (const [id, label] of Object.entries(EXTRA)) opt("extras", { id, label });
opt("frameType", { id: "adjustable", label: "Регулируема каса" });
opt("frameType", { id: "fixed", label: "Фиксирана каса", hint: "за стена с една дебелина" });
opt("frameType", { id: "discreet", label: "Скрита каса DISCREET" });
opt("frameColour", { id: "match", label: "Като крилото" });
opt("handleModel", { id: "none", label: "Без дръжка", isNone: true });

/* ── еталонните колекции ── */
const sofia = readDoc("SOFIA-Optimo.md");
const grand = readDoc("GRAND-part-2.md");
const grandPart1 = existsSync(path.join(DIR, "GRAND-part-1.md")) ? readDoc("GRAND-part-1.md") : null;
if (grandPart1) general.push("GRAND-part-1.md е прочетен: пълната таблица на дървената каса с фалц по дебелина и всички первази при обхват B.");
else general.push("**GRAND-part-1.md липсва в папката.** Касата с фалц на Premium има цена само за обхватите, които другите отчети повтарят (B, C, D, G, L, W); первазите са само STANDARD, DELUX и P4S 2-str. Останалото е „цена при запитване“.");

const O = lineIds("Optimo");
const P = lineIds("Premium");
const SWING = cond("construction", "swing");

/* Optimo: каса по дебелина на стената */
const oRanges: Range[] = [];
{
  const t41 = section(sofia, /^4\.1/)!.tables[0];
  for (const r of t41.rows) {
    const range = rangeOf("o", r[1]);
    if (!range || r[0] !== "ADJUSTABLE" || !/^(80|60–90)$/.test(r[3]) || shaky(r[5]) || /height/.test(r[5])) continue;
    oRanges.push(range);
    add("frame", "base", [cond("collection", ...O), cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "rebated"), cond("wallRange", range.id)], euros(r[5])[0]);
  }
  const byLetter = (label: string) => oRanges.find((x) => x.letter === label || `${x.min}-${x.max}` === label);
  // без фалц: таблица с три двойки колони
  for (const r of section(sofia, /^4\.2/)!.tables[1].rows)
    for (let i = 0; i < r.length; i += 2) {
      const range = rangeOf("o", r[i] ?? "");
      if (range && r[i + 1] && !shaky(r[i + 1])) add("frame", "base", [cond("collection", ...O), cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "flush"), cond("wallRange", range.id)], euros(r[i + 1])[0]);
    }
  // обръщаема: един ред „A 384,44 · B 384,44 · …“
  const rev = /Reversible by thickness[^:]*:([^\n]+)/.exec(section(sofia, /^4\.3/)!.text)?.[1] ?? "";
  for (const m of rev.replace(/\*/g, "").matchAll(/(?:^|·)\s*([A-Z]|\d{3}-\d{3})\s+(\d+,\d\d)/g)) {
    const range = byLetter(m[1]);
    if (range) add("frame", "base", [cond("collection", ...O), cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "reversible"), cond("wallRange", range.id)], Number(m[2].replace(",", ".")));
  }
  // скрита каса: без дебелина; цената е по посока на отваряне и брой панти (сиви)
  for (const r of section(sofia, /^4\.4/)!.tables[0].rows) {
    if (/width 100/.test(r[0])) continue;
    const rebate = /inwards/.test(r[0]) ? "discreet-in" : "discreet-out";
    const n = /3 pcs/.test(r[0] + r[1]) ? 3 : 2;
    if (!/GREY/.test(r[1])) continue;
    add("frame", "base", [cond("collection", ...O), cond("frameType", "discreet"), cond("rebate", rebate), cond("hinges", `discreet${n}`)], euros(r[2])[0]);
  }
  // фиксирана каса
  const fixed = section(sofia, /^4\.7/)!.tables[0].rows.find((r) => /^FIXED/.test(r[0]));
  if (fixed) for (const rebate of ["rebated", "flush"]) add("frame", "base", [cond("collection", ...O), cond("frameType", "fixed"), cond("rebate", rebate)], euros(fixed[2])[0]);
}

/* Premium: каса по дебелина */
const wRanges: Range[] = [];
const mRanges: Range[] = [];
{
  // MDF 28 мм, без фалц: пълна таблица в GRAND част 2
  for (const r of section(grand, /^MDF 28 mm gap-free frame by thickness/)!.tables[0].rows) {
    const range = rangeOf("m", r[1]);
    if (!range) continue;
    mRanges.push(range);
    if (shaky(r[5])) {
      general.push(`Premium, каса MDF без фалц ${range.min}–${range.max} мм: отчетът я означава като ненадеждна → цена при запитване.`);
      continue;
    }
    add("frame", "base", [cond("collection", ...P), cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "flush"), cond("wallRange", range.id)], euros(r[5])[0]);
  }
  // дървена 47 мм, с фалц: от част 1, ако я има; иначе само потвърдените в другите отчети обхвати
  const known = new Map<string, number>();
  const base = euros(section(grand, /^2\. Frame by width/)!.tables[0].rows.find((r) => r[3] === "80" && r[4] === "Right")![6])[0];
  known.set("B", base);
  const add7 = section(grand, /^7\. Additivity/)!.text;
  for (const m of add7.matchAll(/thickness ([A-Z]) \+€ (\d+,\d\d)|,\s*([A-Z]) \+€ (\d+,\d\d)(?=[, ])/g)) known.set(m[1] ?? m[3], r2(base + Number((m[2] ?? m[4]).replace(",", "."))));
  const frames = /B 75-95 € (\d+,\d\d); L 280-300 € (\d+,\d\d); W 480-500 € (\d+,\d\d)/.exec(readDoc("BARCELONA-Premium.md").sections.find((s) => s.title === "Frames")!.text);
  if (frames) {
    known.set("L", Number(frames[2].replace(",", ".")));
    known.set("W", Number(frames[3].replace(",", ".")));
  }
  // буквите на Premium след B следват тези на Optimo (D, G, L и W съвпадат в отчетите); B е 75–95, C е 95–120
  const scheme: [string, number, number][] = [["B", 75, 95], ["C", 95, 120], ...oRanges.filter((x) => x.letter >= "D" && x.letter <= "W" && x.letter).map((x) => [x.letter, x.min, x.max] as [string, number, number])];
  const part1Rows = grandPart1 ? (section(grandPart1, /^Adjustable wooden 47 mm/)?.tables[0]?.rows ?? []) : [];
  if (part1Rows.length) {
    // част 1: пълната таблица по дебелина. Обхватите, които част 2 и другите отчети повтарят, трябва да съвпадат
    for (const r of part1Rows) {
      const range = rangeOf("w", r[0].replace(/–/g, "-"));
      if (!range) continue;
      wRanges.push(range);
      if (shaky(r[1])) {
        general.push(`Premium, дървена каса с фалц ${range.min}–${range.max} мм: отчетът я означава като ненадеждна → цена при запитване.`);
        continue;
      }
      const list = euros(r[1])[0];
      const again = known.get(range.letter);
      if (again !== undefined && Math.abs(again - list) > 0.011) general.push(`Premium, дървена каса с фалц ${range.letter}: част 1 и другите отчети дават различна сума; взета е тази от част 1.`);
      add("frame", "base", [cond("collection", ...P), cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "rebated"), cond("wallRange", range.id)], list);
    }
    general.push(`Premium, дървена каса с фалц: ${wRanges.length} обхвата от GRAND част 1, всички с цена освен изрично означените.`);
  } else {
    for (const [letter, min, max] of scheme) {
      const range = { id: `w-${min}`, min, max, letter };
      wRanges.push(range);
      const list = known.get(letter);
      if (list !== undefined) add("frame", "base", [cond("collection", ...P), cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "rebated"), cond("wallRange", range.id)], list);
    }
    general.push(`Premium, дървена каса с фалц: с цена са обхватите ${[...known.keys()].sort().join(", ")}; останалите до W са „цена при запитване“.`);
  }
  {
    // „Follow-up 2“, т. 5: пълен комплект Reversible. Касата е MDF 28 мм, обхват A 75–85; цената зависи от цвета на
    // пантите. В конфигуратора няма избор на цвят на пантите: с цена е сивият (стандартният, прочетен два пъти).
    const rows = section(grand, /^5\. Reversible complete set/)?.tables[0]?.rows ?? [];
    const grey = rows.find((r) => /grey|SZARY/i.test(r[0]));
    const range = mRanges.find((x) => x.min === 75);
    if (grey && range && !shaky(grey[1])) {
      const list = euros(grey[1])[0];
      add("frame", "base", [cond("collection", ...P), cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "reversible"), cond("wallRange", range.id)], list);
      const others = rows.filter((r) => r !== grey).map((r) => `${r[0].replace(/^.*–\s*/, "")} ${r2(euros(r[1])[0] - list) >= 0 ? "+" : ""}${r2(euros(r[1])[0] - list)}`);
      general.push(`Premium, обръщаема каса (Reversible): с цена е обхватът ${range.min}–${range.max} мм със сиви панти (Follow-up 2); другите цветове панти се различават (${others.join("; ")}) и се уточняват при запитване; останалите дебелини са „цена при запитване“. Бравите са само магнитни.`);
    } else general.push("Premium, обръщаема каса (Reversible): няма четим ред в отчета → цена при запитване.");
  }
  // фиксирана каса
  const fixed = /One thickness only[^\n]*Frame € (\d+,\d\d)/.exec(section(grand, /^FIXED door frame/)!.text);
  if (fixed) for (const rebate of ["rebated", "flush"]) add("frame", "base", [cond("collection", ...P), cond("frameType", "fixed"), cond("rebate", rebate)], Number(fixed[1].replace(",", ".")));
}

/* цветовете */
const O_COLOURS: [string, string, string][] = [
  ["01", "Бял мат", "#f1efe9"], ["05", "Дъб екрю", "#d8c7a6"], ["06", "Натурален дъб", "#c9a26f"], ["07", "Дъб капучино", "#a98a68"], ["08", "Рустикален дъб", "#9a7447"],
  ["09", "Омаслен дъб", "#8a6a45"], ["11", "Дъб шоколад", "#5a4032"], ["12", "Черен мат", "#262524"], ["14", "Среднощно синьо", "#27344a"], ["15", "Светлосиво", "#c9c8c4"],
  ["16", "Кашмир", "#cdbfae"], ["17", "Маслина, структура", "#6f7256"], ["18", "Черен, структура", "#2c2b2a"],
];
for (const [code, label, swatch] of O_COLOURS) opt("colour", { id: `o${code}`, label: `${code} ${label}`, swatch, group: "optimo" });
const AZURE: [string, string, string][] = [
  ["01", "Mottled", "#d9cdb6"], ["02", "Дъб натур", "#c8a877"], ["03", "Капучино", "#a88c6c"], ["04", "Сив", "#9a958c"], ["05", "Златен дъб", "#b98743"], ["06", "Калвадос", "#a8622f"],
  ["08", "Светлокафяв", "#8b6442"], ["09", "Brunate", "#5c4334"],
];
for (const [code, label, swatch] of AZURE) opt("colour", { id: `a${code}`, label: `${code} ${label}`, swatch, group: "azure" });
const RAL: [string, string, string][] = [
  ["9016", "Неутрално бяло", "#f1f0ea"], ["9003", "Скандинавско бяло", "#ecece7"], ["7047", "Млечносиво", "#c8c8c7"], ["7030", "Каменносиво", "#939388"], ["s2005", "Кашмир NCS S 2005-Y50R", "#d2c6b8"],
  ["6003", "Каки", "#50533c"], ["5008", "Тихоокеанско синьо", "#2b3a44"], ["9004", "Черен", "#2b2b2c"], ["ultramat", "Черен Ultramat", "#1f1f20"],
];
for (const [code, label, swatch] of RAL) opt("colour", { id: `r${code}`, label: /^\d/.test(code) ? `RAL ${code} ${label}` : label, swatch, group: "ral" });
opt("colour", { id: "rother", label: "Друг цвят по RAL", hint: "кодът се уточнява при запитване", group: "ral" });
const colourIds = (group: string) => params.colour.filter((c) => c.group === group).map((c) => c.id);

/* Premium: скрита каса по цвят и брой панти (допълнението от 14.12) */
{
  const t = sectionsOf(grand, /^Follow-up/).flatMap((s) => s.tables).find((x) => /Discreet hinges/.test(x.head.join()));
  for (const r of t?.rows ?? []) {
    if (!/^GRAND/.test(r[0])) continue;
    const family = /RAL/.test(r[1]) ? "ral" : "azure";
    const n = Number(/(\d) pcs/.exec(r[2])?.[1]);
    for (const rebate of ["discreet-in", "discreet-out"]) add("frame", "base", [cond("collection", ...P), cond("frameType", "discreet"), cond("rebate", rebate), cond("hinges", `discreet${n}`), cond("colour", ...colourIds(family))], euros(r[3])[0]);
  }
  general.push("Premium, скрита каса DISCREET: цената е по цвят (дървесен или RAL) и брой панти, както обяснява допълнението от 14.12. Прочетена е за отваряне навътре; за отваряне навън е приета същата. В дървесен цвят порталът не дава код на касата: за потвърждение от Barański.");
}

/* первазите */
const BAND_BG: [RegExp, string, string][] = [
  [/^STANDARD Type A 45°$/, "std-a", "Стандартен, срез под 45°"],
  [/^STANDARD Type B 90°$/, "std-b", "Стандартен, срез под 90°"],
  [/^STANDARD Type A 45° elongated/, "std-a-long", "Стандартен 45°, с удължено перо"],
  [/^STANDARD Type B 90° elongated/, "std-b-long", "Стандартен 90°, с удължено перо"],
  [/^DELUX$/, "delux", "DELUX"],
  [/^DELUX extended/, "delux-long", "DELUX, с удължено перо"],
  [/^PORTAL from the leaf side$/, "portal-leaf", "PORTAL от страната на крилото"],
  [/^PORTAL on the frame side$/, "portal-frame", "PORTAL от страната на касата"],
  [/^PORTAL on two sides$/, "portal-both", "PORTAL от двете страни"],
];
for (const r of section(sofia, /^4\.5/)!.tables[0].rows) {
  const band = BAND_BG.find(([re]) => re.test(r[0].replace(/\s*\(.*\)$/, "")));
  if (!band) continue;
  opt("architrave", { id: band[1], label: band[2] });
  add("frame", "surcharge", [cond("collection", ...O), cond("architrave", band[1])], /base/.test(r[2]) ? 0 : (diffs(r[2])[0] ?? (/€ 0/.test(r[2]) ? 0 : NaN)), "architrave");
}
/** Первазите на Premium от GRAND част 1: име от портала → код и надпис */
function premiumBand(name: string): { id: string; label: string } | null {
  const FAMILY: [RegExp, string, string][] = [
    [/^STANDARD Type A/, "std-a", "Стандартен, срез под 45°"],
    [/^STANDARD Type B/, "std-b", "Стандартен, срез под 90°"],
    [/^DELUX/, "delux", "DELUX"],
    [/^P4S/, "p4s", "P4S"],
    [/^P4\b/, "p4", "P4"],
    [/^RETRO Plus/, "retro-plus", "RETRO Plus"],
    [/^PRESTIGE P4S/, "prestige-p4s", "Пакет PRESTIGE P4S с цокъл и корона"],
    [/^PRESTIGE P5S/, "prestige-p5s", "Пакет PRESTIGE P5S с цокъл и корона"],
    [/^WERONA II\b/, "werona-2", "Пакет WERONA II"],
    [/^WERONA I\b/, "werona-1", "Пакет WERONA I"],
    [/^(?:Panel )?30 cm/, "panel-30", "Хоризонтален панел 30 см"],
    [/^(?:Panel )?100 cm/, "panel-100", "Хоризонтален панел 100 см"],
  ];
  const family = FAMILY.find(([re]) => re.test(name));
  if (!family) return null;
  const panel = family[1].startsWith("panel");
  const side = /\b2-(?:st|pl)/.test(name) ? "2" : panel && /from (?:the )?sash/.test(name) ? "leaf" : panel && /from (?:the )?frame/.test(name) ? "frame" : /\b1-(?:st|pl|pan)/.test(name) ? "1" : "";
  const long = /elongated|extended|tongue-in-groove/.test(name);
  const sideText: Record<string, string> = { "1": "от едната страна", "2": "от двете страни", leaf: "от страната на крилото", frame: "от страната на касата" };
  return { id: [family[1], side, long ? "long" : ""].filter(Boolean).join("-"), label: [family[2], sideText[side], long ? "с удължено перо" : ""].filter(Boolean).join(", ") };
}
const part1Bands = grandPart1 ? (section(grandPart1, /^Bands at B/)?.tables[0]?.rows ?? []) : [];
if (part1Bands.length) {
  const ids: string[] = [];
  for (const r of part1Bands) {
    const band = premiumBand(r[0]);
    if (!band || ids.includes(band.id)) {
      general.push(`Premium, перваз „${r[0]}“: не е разчетен → не се предлага.`);
      continue;
    }
    ids.push(band.id);
    opt("architrave", { id: band.id, label: band.label, mfrLabel: r[0] });
    const list = /^€ 0/.test(r[2].trim()) ? 0 : diffs(r[2])[0];
    if (list === undefined || shaky(r[2])) general.push(`Premium, перваз „${r[0]}“: без разчетена сума → цена при запитване.`);
    else add("frame", "surcharge", [cond("collection", ...P), cond("architrave", band.id)], list, "architrave");
  }
  rule("architrave", [cond("collection", ...P)], { allow: ids }, "Не се предлага за тази колекция");
  rule("architrave", [cond("collection", ...O)], { deny: ids.filter((id) => !BAND_BG.some((b) => b[1] === id)) }, "Не се предлага за тази колекция");
  general.push(`Premium, первази: ${ids.length} от GRAND част 1. Прочетени са при обхват B 75–95; за другите обхвати доплащането е прието същото (проверките на сборовете в част 2 го потвърждават за DELUX и P4S).`);
  if (part1Bands.some((r) => /tongue-in-groove/.test(r[0]))) general.push("Premium, пакет WERONA „2-ply, tongue-in-groove“: по реда в менюто е вариантът от двете страни с удължено перо; така е показан. За потвърждение.");
} else {
  opt("architrave", { id: "p4s-2", label: "P4S от двете страни" });
  const text = section(grand, /^7\. Additivity/)!.text;
  const delux = /DELUX \+€ (\d+,\d\d)/.exec(text);
  const p4s = /P4S 2-str\. \+€ (\d+,\d\d)/.exec(text);
  add("frame", "surcharge", [cond("collection", ...P), cond("architrave", "std-a")], 0, "architrave");
  if (delux) add("frame", "surcharge", [cond("collection", ...P), cond("architrave", "delux")], Number(delux[1].replace(",", ".")), "architrave");
  if (p4s) add("frame", "surcharge", [cond("collection", ...P), cond("architrave", "p4s-2")], Number(p4s[1].replace(",", ".")), "architrave");
  rule("architrave", [cond("collection", ...P)], { allow: ["std-a", "delux", "p4s-2"] }, "Не се предлага за тази колекция");
  rule("architrave", [cond("collection", ...O)], { deny: ["p4s-2"] }, "Не се предлага за тази колекция");
}

/* плъзгащите системи */
interface Sys {
  id: string;
  label: string;
  re: RegExp;
  group?: string;
  kind: "wall" | "cassette" | "magic";
}
const SYSTEMS: Sys[] = [
  { id: "rails", label: "По стената, с релса и маска", re: /DOOR WITH RAILS|Rails/i, kind: "wall" },
  { id: "loft-glass", label: "По стената, LOFT GLASS, черна, със самозатваряне", re: /LOFT GLASS|GLASS Loft/i, kind: "wall" },
  { id: "loft-wood", label: "По стената, LOFT WOOD, черна, със самозатваряне", re: /LOFT WOOD/i, kind: "wall" },
  { id: "gk100-optimo", label: "В стената, касета за гипсокартон 100", re: /"100" OPTIMO/, group: "cassette", kind: "cassette" },
  { id: "case", label: "В стената, касета CASE без рамка", re: /Bezram|CASE/, group: "cassette", kind: "cassette" },
  { id: "gk100-pw", label: "В стената, касета за гипсокартон 100", re: /"100" PW/, group: "cassette", kind: "cassette" },
  { id: "gk125-pw", label: "В стената, касета за гипсокартон 125", re: /"125" PW/, group: "cassette", kind: "cassette" },
  { id: "magic-skirting", label: "Magic, под перваза", re: /MAGIC - under/, kind: "magic" },
  { id: "magic-plain", label: "Magic, без перваз", re: /MAGIC - without/, kind: "magic" },
];
for (const s of SYSTEMS) opt("slidingSystem", { id: s.id, label: s.label, ...(s.group ? { group: s.group } : {}) });
const sysIds = (kind: Sys["kind"]) => SYSTEMS.filter((s) => s.kind === kind).map((s) => s.id);
rule("slidingSystem", [cond("construction", "slide-wall")], { allow: sysIds("wall") }, "Тази система е за друг вид плъзгане");
rule("slidingSystem", [cond("construction", "slide-cassette")], { allow: sysIds("cassette") }, "Тази система е за друг вид плъзгане");
rule("slidingSystem", [cond("construction", "slide-magic")], { allow: sysIds("magic") }, "Тази система е за друг вид плъзгане");
rule("slidingSystem", [cond("collection", ...O)], { deny: ["gk100-pw", "gk125-pw"] }, "Не се предлага за тази колекция");
rule("slidingSystem", [cond("collection", ...P)], { deny: ["gk100-optimo", "case"] }, "Не се предлага за тази колекция");
/** цените на системите на еталона: [единична, двойна] по система */
/** редовете на таблицата „Sliding systems and cassettes by leaf width“ от „Follow-up 2“ на еталона */
const slidingByWidth = (doc: Doc): string[][] => doc.sections.find((x) => /Sliding systems and cassettes by leaf width/.test(x.title))?.tables[0]?.rows ?? [];
const refSystems = new Map<string, Map<string, [number?, number?]>>();
{
  const o = new Map<string, [number?, number?]>();
  for (const r of section(sofia, /^6\./)!.tables[0].rows) {
    const sys = SYSTEMS.find((s) => s.re.test(r[1]));
    if (!sys || shaky(r[2])) continue;
    const slot = o.get(sys.id) ?? [];
    slot[/^Double/.test(r[0]) ? 1 : 0] = euros(r[2])[0];
    o.set(sys.id, slot);
  }
  // двойната LOFT GLASS показва цената на единичната и код без ширина: отчетът я означава за потвърждение
  const lg = o.get("loft-glass");
  if (lg) lg[1] = undefined;
  general.push("Optimo, двукрила плъзгаща LOFT GLASS: порталът показва цената на единичната и код без ширина → цена при запитване.");
  refSystems.set("Optimo", o);
  const p = new Map<string, [number?, number?]>();
  for (const t of section(grand, /^9\./)!.tables)
    for (const r of t.rows) {
      const sys = SYSTEMS.find((s) => s.re.test(r[1]) || s.re.test(r[0]));
      const price = t.head.includes("System price") ? r[t.head.indexOf("System price")] : "";
      if (sys && price && !shaky(price)) p.set(sys.id, [euros(price)[0]]);
    }
  refSystems.set("Premium", p);
  // „Follow-up 2“: таблиците по ширина дават и двукрилите с еднакви крила 60–90 (LOFT GLASS и 100+100 са ненадеждни)
  for (const [line, doc, map] of [["Optimo", sofia, o], ["Premium", grand, p]] as const) {
    for (const r of slidingByWidth(doc)) {
      if (!/^Double/.test(r[0]) || /100\+100/.test(r[1]) || shaky(r.join(" "))) continue;
      const names = r[3].split("/").map((x) => SYSTEMS.find((s) => s.kind === (/cassette/i.test(r[0]) ? "cassette" : "wall") && s.re.test(x.trim())));
      const list = euros(r[4]);
      names.forEach((sys, i) => {
        if (!sys || sys.id === "loft-glass") return;
        const price = list.length === names.length ? list[i] : list[0];
        const slot = map.get(sys.id) ?? [];
        if (slot[1] !== undefined && price !== undefined && Math.abs(slot[1] - price) > 0.005) general.push(`${line}, двукрила ${sys.id}: Follow-up 2 дава друга цена от по-ранното четене; взета е новата.`);
        if (price !== undefined) slot[1] = price;
        map.set(sys.id, slot);
      });
    }
  }
}

/* дръжките */
const HANDLE_COLOUR: Record<string, string> = {
  Chrome: "Хром", "Satin chrome": "Сатениран хром", "Satin matt": "Сатен мат", Nickel: "Никел", Titan: "Титан", Black: "Черна", "Black matt": "Черна мат", Gold: "Златна", "Gold matt": "Златна мат",
  Copper: "Медна", White: "Бяла", Graphite: "Графит", "Chrome matt": "Хром мат", "Polished chrome": "Полиран хром", Brass: "Месинг", "Antique brass": "Старо злато",
  "Satin brass": "Сатениран месинг", "Brushed brass": "Четкан месинг", "Polished brass": "Полиран месинг", "Hammered brass": "Кован месинг", "Brushed nickel matt": "Четкан никел мат",
  "Polished nickel": "Полиран никел", "Hammered nickel": "Кован никел", "Brushed chrome": "Четкан хром", "Gold satin": "Златен сатен", Satin: "Сатен", "Black structure": "Черна, структура", Kashmir: "Кашмир",
};
const handleNotes: string[] = [];
{
  const t = section(grand, /^11\. Handles/)!.tables[0];
  const untranslated = new Set<string>();
  for (const r of t.rows) {
    const range = /^OPTIMO/.test(r[0]) ? "o" : "p";
    const id = `${range}-${slug(r[1])}`;
    const colour = slug(r[2]);
    if (!HANDLE_COLOUR[r[2]]) untranslated.add(r[2]);
    opt("handleModel", { id, label: r[1].replace(/\b([A-Z])([A-Z]+)\b/g, (_, a: string, b: string) => a + b.toLowerCase()), group: range === "o" ? "Optimo" : "Premium", mfrLabel: `${r[0]} ${r[1]}` });
    opt("handleColour", { id: colour, label: HANDLE_COLOUR[r[2]] ?? r[2], mfrLabel: r[2] });
    const allowed = rules.find((x) => x.param === "handleColour" && x.when[0].in[0] === id);
    if (allowed) allowed.allow!.push(colour);
    else rule("handleColour", [cond("handleModel", id)], { allow: [colour] }, "Този модел не се предлага в този цвят");
    if (r.slice(3).some(shaky)) {
      handleNotes.push(`${r[1]} ${r[2]}: означена като ненадеждна в отчета → цена при запитване`);
      continue;
    }
    LOCK_FN.forEach(([fn], i) => add("handle", "base", [cond("handleModel", id), cond("handleColour", colour), cond("lockFunction", fn)], euros(r[3 + i])[0]));
  }
  if (untranslated.size) handleNotes.push(`Цветове на дръжки без превод (показват се с името от отчета): ${[...untranslated].join(", ")}`);
}
applies.push({ param: "handleModel", when: [SWING] });

/* ── общите доплащания на еталоните и разликите по колекции ── */

interface Sur {
  width100: [number?, number?];
  height: [number?, number?];
  twoColours: [number?, number?] | null;
  edgeBlack: number | null;
  lockColour?: number;
  vent: Map<string, number>;
  slidingLeaf?: number;
  doubleFrame?: number;
}
const sofiaSur = section(sofia, /^2\. Surcharges/)!.tables[0].rows;
const find = (rows: string[][], re: RegExp, choice?: RegExp) => rows.find((r) => re.test(r[0]) && (!choice || choice.test(r[1])));
const ventOf = (rows: string[][], into: Map<string, number>, dropped: Set<string>) => {
  for (const r of rows.filter((x) => /^Ventilation/.test(x[0]))) {
    const names = r[1].split(/\s*\/\s*/);
    const amounts = diffs(r[2]);
    names.forEach((name, i) => {
      const v = VENT.find(([re]) => re.test(name));
      if (!v) return;
      if (/n\/a|not offered/.test(r[2] + (r[4] ?? ""))) dropped.add(v[1]);
      else if (amounts.length) into.set(v[1], amounts[Math.min(i, amounts.length - 1)]);
    });
  }
};
const refSur: Record<Line, Sur> = {
  Optimo: {
    width100: diffs(find(sofiaSur, /^Width/)![2]) as [number, number],
    height: diffs(find(sofiaSur, /^Height/)![2]) as [number, number],
    twoColours: diffs(find(sofiaSur, /^Two colours/)![2]) as [number, number],
    edgeBlack: diffs(find(sofiaSur, /^Periphery/)![2])[0],
    lockColour: diffs(find(sofiaSur, /^Lock, standard/, /Black/)![2])[0],
    vent: new Map(),
    doubleFrame: euros(section(sofia, /^5\./)!.tables[0].rows[0][2])[2],
  },
  Premium: {
    // част 1 липсва: общите доплащания на Premium се четат от редовете „as GRAND“ на BARCELONA, които ги повтарят
    width100: [undefined, undefined],
    height: [undefined, undefined],
    twoColours: [undefined, undefined],
    edgeBlack: null,
    vent: new Map(),
    doubleFrame: euros(section(grand, /^8\./)!.tables[0].rows.find((r) => /^80 \+ 80/.test(r[0]))![3])[0],
  },
};
ventOf(sofiaSur, refSur.Optimo.vent, new Set());
{
  const b = section(readDoc("BARCELONA-Premium.md"), /^Surcharges/)!.tables[0].rows;
  const wh = diffs(find(b, /^Width 100/)![2]);
  refSur.Premium.width100 = [wh[0], wh[1]];
  refSur.Premium.height = [wh[2], wh[3]];
  refSur.Premium.twoColours = diffs(find(b, /^Two colours/)![2]) as [number, number];
  refSur.Premium.lockColour = diffs(find(b, /^Lock/)![2])[0];
  const v = find(b, /^Ventilation/)![1];
  const small = diffs(v.split(";")[0])[0];
  for (const id of ["undercut", "shorten", "recovery"]) refSur.Premium.vent.set(id, small);
  refSur.Premium.vent.set("drop-seal", diffs(v.split(";")[1])[0]);
  // плъзгащото крило на GRAND спрямо отваряемото
  const swing = euros(section(grand, /^3\. Heights/)!.tables[0].rows[0][4])[0];
  const sliding = /sliding leaf alone[^€]*€ (\d+,\d\d)/.exec(section(grand, /^9\./)!.text.replace(/\*/g, ""));
  if (sliding) refSur.Premium.slidingLeaf = r2(Number(sliding[1].replace(",", ".")) - swing);
}
{
  const leaf = euros(section(sofia, /^1\. Leaves/)!.tables[0].rows[0][4])[0];
  const sliding = /sliding leaf € (\d+,\d\d)/.exec(section(sofia, /^6\./)!.title);
  if (sliding) refSur.Optimo.slidingLeaf = r2(Number(sliding[1].replace(",", ".")) - leaf);
}

/* плъзгащите дръжки на Optimo (от SOFIA): само хром */
const pulls = new Map<string, number>([["none", 0]]);
for (const r of section(sofia, /^6\./)!.tables[1].rows) {
  const fn = /Hook KEY/.test(r[0]) ? "key" : /Hook WC/.test(r[0]) ? "wc" : /Hook CYLINDER/.test(r[0]) ? "cylinder" : null;
  if (fn && /chrome/.test(r[0]) && !pulls.has(fn)) pulls.set(fn, diffs(r[2])[0]);
}

/* ── бравите и дръжките за плъзгащи врати Premium (GRAND, „Follow-up 2“, т. 2) ── */
const slideLocks = new Map<string, Map<string, number>>();
{
  const rows = section(grand, /^2\. Locks and handles for sliding doors/)?.tables[0]?.rows ?? [];
  const other: string[] = [];
  for (const r of rows) {
    const fn = /Hook KEY/i.test(r[0]) ? "key" : /toilet|WC/i.test(r[0]) ? "wc" : /CYLINDER/i.test(r[0]) ? "cylinder" : /^Handle (rounded|rectangular)/i.test(r[0]) ? "none" : null;
    const diff = euros(r[3])[0];
    if (!fn || diff === undefined) {
      other.push(r[0]);
      continue;
    }
    const byFinish = slideLocks.get(fn) ?? new Map<string, number>();
    for (const [f, re] of [["chrome", /chrome/i], ["black", /black/i], ["gold", /gold/i]] as const) {
      if (!re.test(r[1])) continue;
      const rectangular = /rectangular/i.test(r[0]);
      const had = byFinish.get(f);
      // формата на розетката (заоблена или правоъгълна) не е избор в конфигуратора: ако двете струват различно, цена няма
      if (had !== undefined && Math.abs(had - diff) > 0.005) {
        byFinish.set(f, NaN);
        general.push(`Плъзгащи Premium, брава ${fn} ${f}: заоблената и правоъгълната розетка са с различна цена → цена при запитване.`);
      } else if (had === undefined || !rectangular) byFinish.set(f, diff);
    }
    slideLocks.set(fn, byFinish);
  }
  general.push(`Плъзгащи Premium: бравите и дръжките са с цена от GRAND (Follow-up 2) за всички колекции Premium; бялото не се предлага. Извън конфигуратора остават: ${other.join(", ") || "няма"}.`);
}

/* ── колекциите ── */
const collections: DoorDataset["collections"] = [];
params.model = [];
const SLIDING_KIND: [string, string, Sys["kind"]][] = [["wall", "slide-wall", "wall"], ["cassette", "slide-cassette", "cassette"], ["magic", "slide-magic", "magic"]];

for (const c of cols) {
  const rep: CollectionReport = { id: c.id, label: c.name, line: c.line, file: c.file, models: c.models.length, priced: 0, unpricedModels: [], inherited: [], own: [], unreliable: [], unparsed: [], checks: [] };
  reports.push(rep);
  const { series, hints } = catalogOf(c);
  collections.push({ id: c.id, label: c.name.charAt(0) + c.name.slice(1).toLowerCase(), line: c.line, ...(series ? { catalogSeries: series.slug, catalogVariantId: series.variants[0]?.id } : {}) });
  const ref = c.line === "Optimo" ? "SOFIA" : "GRAND";
  const isRef = c.name === ref;
  const doc = c.file ? readDoc(c.file) : null;
  const here = cond("collection", c.id);
  const sur: Sur = { ...refSur[c.line], vent: new Map(refSur[c.line].vent) };
  const droppedVent = new Set<string>();
  let wholeAsk = false;

  // модели и основна цена на крилото
  const leafRows = isRef && c.name === "GRAND" ? section(grand, /^3\. Heights/)!.tables[0].rows.slice(0, 1).map((r) => ["A.1", r[1], r[2], "H1", r[4]]) : (doc && section(doc, /Leaves$/)?.tables[0]?.rows) ?? [];
  const basePrice = new Map<string, number>();
  const leafStd = new Map<string, { price: number; note: string }[]>();
  for (const r of leafRows) {
    const model = r[0].replace(/^GRAND\s+/, "");
    if (!c.models.includes(model) || r[1] !== "80" || !/^(Rebated|Glass)$/.test(r[2]) || !/^(H1(: STANDARD)?|STANDARD)$/.test(r[3])) continue;
    if (shaky(r[4])) rep.unreliable.push(`крило ${model}: ${r[4]}`);
    else leafStd.set(model, [...(leafStd.get(model) ?? []), { price: euros(r[4])[0], note: r[r.length - 1] ?? "" }]);
  }
  // GLASS: в отчетите няма нито един пълен комплект (бравата на стъкленото крило не може да се избере)
  const glassCol = c.name === "GLASS";
  const glassOptimo = glassCol && c.line === "Optimo";
  // „Follow-up 2“: полето за брава на GLASS вече се попълва с шестте комплекта CLASSIC Slim → пълни комплекти
  const glassFix = glassCol && doc ? section(doc, /^GLASS lock field/) : undefined;
  const glassText = glassFix?.text.replace(/\*/g, "") ?? "";
  const glassSets = glassFix?.tables[0]?.rows ?? [];
  const glassBaseRow = glassSets.find((r) => /OSZCZ/.test(r[0]) && !/Black/i.test(r[0]));
  if (glassCol && !glassBaseRow) {
    wholeAsk = true;
    rep.unreliable.push("цялата колекция: няма четим комплект с брава → цена при запитване");
  }
  if (glassOptimo) {
    const at = (width: string, height: RegExp) => leafRows.find((r) => r[0] === "01" && r[1] === width && height.test(r[3]));
    const base = at("80", /^STANDARD$/);
    const wide = at("100", /^STANDARD$/);
    // ширина 100: само крилото е по-скъпо, касата не се променя
    sur.width100 = base && wide ? [r2(euros(wide[4])[0] - euros(base[4])[0]), 0] : [undefined, undefined];
    // по-ниска врата: крилото е същото; касата е със сумата от отчета
    const lower = at("80", /-2 cm/);
    const lowerFrame = lower ? /frame € ([\d ]+,\d\d)/.exec(lower[6] ?? "") : null;
    const baseFrame = prices.find((x) => x.line === "frame" && x.kind === "base" && x.when.some((w) => w.param === "wallRange" && w.in.includes("o-75")) && x.when.some((w) => w.param === "rebate" && w.in.includes("rebated")));
    sur.height = lowerFrame && baseFrame ? [0, r2(Number(lowerFrame[1].replace(/ /g, "").replace(",", ".")) - baseFrame.list)] : [undefined, undefined];
    sur.edgeBlack = null;
    // касата: „same as SOFIA“ по дебелина, за стъклено крило
    for (const x of prices.filter((x) => x.line === "frame" && x.kind === "base" && x.when.some((w) => w.param === "rebate" && w.in.length === 1 && w.in[0] === "rebated") && x.when.some((w) => w.param === "wallRange" && w.in[0].startsWith("o-")) && x.when.some((w) => w.param === "leafCount" && w.in[0] === "single")))
      add("frame", "base", [here, cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "glass"), x.when.find((w) => w.param === "wallRange")!], x.list);
    rep.inherited.push("каса по дебелина: като SOFIA (с фалц), за стъклено крило; без доплащане на касата за ширина 100");
  }
  if (glassBaseRow) {
    const wide = /01 at width 100: € ([\d  ]+,\d\d) \(set € ([\d  ]+,\d\d)\)/.exec(glassText);
    const num = (t: string) => Number(t.replace(/[  ]/g, "").replace(",", "."));
    const leaf80 = euros(glassBaseRow[1])[0];
    const frame80 = euros(glassBaseRow[3])[0];
    if (wide && leaf80 !== undefined && frame80 !== undefined) sur.width100 = [r2(num(wide[1]) - leaf80), r2(num(wide[2]) - num(wide[1]) - frame80)];
    if (c.line === "Premium") {
      // касата: фиксираната 42x90 от комплекта; регулируемата дървена е „same as GRAND“ по дебелина
      if (frame80 !== undefined) add("frame", "base", [here, cond("frameType", "fixed"), cond("rebate", "glass")], frame80);
      for (const x of prices.filter((x) => x.line === "frame" && x.kind === "base" && x.when.some((w) => w.param === "rebate" && w.in.length === 1 && w.in[0] === "rebated") && x.when.some((w) => w.param === "wallRange" && w.in[0].startsWith("w-")) && x.when.some((w) => w.param === "leafCount" && w.in.includes("single"))))
        add("frame", "base", [here, cond("leafCount", "single"), cond("frameType", "adjustable"), cond("rebate", "glass"), x.when.find((w) => w.param === "wallRange")!], x.list);
      rep.inherited.push("каса: фиксирана 42x90 от комплекта (Follow-up 2); регулируема по дебелина като GRAND (с фалц), за стъклено крило");
      sur.edgeBlack = null;
    }
    const frames = new Set(glassSets.map((r) => euros(r[3])[0]));
    rep.checks.push(`комплекти CLASSIC Slim: ${glassSets.length} реда, касата е ${frames.size === 1 ? "една и съща при всички" : "различна по комплекти (с цена е тази на основния)"}`);
  }
  for (const model of c.models) {
    const id = modelId(c, model);
    const hint = hints.get(model.toUpperCase());
    params.model.push({ id, label: `${collections[collections.length - 1].label} ${model}`, group: c.id, mfrLabel: `${c.name} ${model}`, ...(hint ? { hint } : {}) });
  }

  // отваряния, фалц, цветове
  const constructions = ["swing", ...SLIDING_KIND.filter(([key]) => c.has[key]).map(([, id]) => id)];
  // Magic (собственик, 14.12): Optimo SOFIA, TREND и OPERA; Premium само BARCELONA B.5 и LUPO A.1/A.2
  const magic = c.has.magic && (c.line === "Premium" ? ["BARCELONA", "LUPO"].includes(c.name) : ["SOFIA", "TREND", "OPERA"].includes(c.name));
  rule("construction", [here], { allow: constructions.filter((x) => x !== "slide-magic" || magic) }, "Не се предлага за тази колекция");
  if (c.has.magic && !magic) rep.own.push("Magic: отчетът го предлага, но по решение на собственика не е за тази колекция");
  if (magic && c.magicOnly.length) rule("construction", [cond("model", ...c.models.filter((m) => !c.magicOnly.includes(m)).map((m) => modelId(c, m)))], { deny: ["slide-magic"] }, `Magic се предлага само за ${c.magicOnly.join(" и ")}`);
  if (c.slidingOnly.length) rule("construction", [cond("model", ...c.models.filter((m) => !c.slidingOnly.includes(m)).map((m) => modelId(c, m)))], { allow: ["swing"] }, `Плъзгаща е само ${c.slidingOnly.join(", ")}`);
  if (!c.has.dswing) rule("leafCount", [here, SWING], { allow: ["single"] }, "Тази колекция няма двукрила отваряема врата");
  rule("rebate", [here], { allow: c.rebates.length ? c.rebates : ["rebated"] }, "Не се предлага за тази колекция");

  let families = c.line === "Optimo" ? ["optimo"] : ["azure", "ral"];
  const colourText = doc ? (section(doc, /^Colours$/)?.text ?? "") : "";
  if (/no Azure|RAL standard and RAL non-standard only/i.test(colourText + (doc?.sections[0].text ?? "") + (doc?.sections[1]?.text ?? ""))) families = ["ral"];
  if (/Azure standard only/i.test(colourText) || (doc && find(section(doc, /^Surcharges/)?.tables[0]?.rows ?? [], /^Colours?$/, /RAL/) && /not offered/.test(find(section(doc, /^Surcharges/)!.tables[0].rows, /^Colours?$/, /RAL/)![2]))) families = ["azure"];
  if (c.name === "GLASS") {
    families = [];
    rep.own.push("цвят: стъклено крило, без цветовете на линията");
  }
  rule("colour", [here], { allow: families.flatMap(colourIds) }, "Този цвят не се предлага за колекцията");
  if (!families.length) applies.push({ param: "colour", when: [cond("collection", ...cols.filter((x) => x.name !== "GLASS").map((x) => x.id))] });

  // раздел „Surcharges“: разликите спрямо еталона
  const rows = isRef ? [] : (doc && section(doc, /^Surcharges/)?.tables[0]?.rows) ?? [];
  const glass = new Map<string, number | null>();
  const extras = new Map<string, { list: number; models: string[] }>();
  let application: number | null = null;
  let stabilisers = false;
  for (const r of isRef && c.name === "SOFIA" ? sofiaSur : rows) {
    const [option, choice, difference] = r;
    const note = r[4] ?? "";
    const all = `${choice} ${difference} ${note}`;
    const same = /\b(same as|as) (GRAND|SOFIA)\b/i.test(note) && !/differs/.test(note);
    const off = /not offered|no .* field|^n\/a/i.test(`${difference} ${note}`) && !diffs(difference).length;
    const tag = `${option}: ${choice}`.replace(/\s+/g, " ").slice(0, 90);
    if (/^Glass/.test(option)) {
      const gids = glassIds(choice);
      const amount = /€ 0(?! shown)/.test(difference) && !diffs(difference).length ? 0 : (diffs(difference)[0] ?? diffs(note)[0]);
      // WENUS дава цени, не разлики: „= the unglazed leaf price“ е базата
      const wenus = /unglazed leaf price/.test(note) ? 0 : amount;
      if (!gids.length || shaky(difference) || /unreliable|twice/.test(note) || wenus === undefined) {
        for (const g of gids) if (!glass.has(g)) glass.set(g, null);
        rep.unreliable.push(`стъкло „${choice.slice(0, 60)}“: ${difference} → цена при запитване`);
      } else for (const g of gids) glass.set(g, wenus);
      continue;
    }
    if (/^Mirror/.test(option)) {
      const kind = /Framed/.test(choice) ? "mirror-framed" : "mirror-full";
      const amount = diffs(difference)[0];
      const models = /^Mirror \(([A-Z]\.\d+)/.exec(option)?.[1];
      if (amount === undefined || shaky(difference)) rep.unreliable.push(`${tag}: ${difference} → цена при запитване`);
      else {
        extras.set(`${kind}-1`, { list: amount, models: models ? [models] : [] });
        extras.set(`${kind}-2`, { list: exact(amount) * 2, models: models ? [models] : [] });
        rep.own.push(`${EXTRA[`${kind}-1`]}: в „Още настройки“${models ? ` (прочетено на ${models})` : ""}`);
      }
      continue;
    }
    if (/Steel leaf stabilisers/.test(option + choice)) {
      const amount = diffs(difference)[0];
      if (amount !== undefined) {
        extras.set("stabilisers", { list: amount, models: [] });
        stabilisers = true;
      }
      continue;
    }
    if (/LUSTROOM/.test(option + choice)) {
      const amount = diffs(difference)[0];
      if (amount !== undefined && !off) extras.set("lustroom", { list: amount, models: /MAGIC|EXTERNAL side fo/.test(option + choice) && c.line === "Premium" ? c.magicOnly : [] });
      else extras.delete("lustroom");
      continue;
    }
    if (/^Application side/.test(option)) {
      const d = diffs(difference);
      const abs = euros(difference);
      application = d.length ? d[0] : abs.length >= 2 ? r2(abs[1] - abs[0]) : null;
      rep.own.push(`мотив само от едната страна: ${application === null ? "без цена" : "по-евтино, в „Още настройки“"}`);
      continue;
    }
    if (/^Width/.test(option) && /100/.test(option + choice) && isRef) continue;
    if (/^Width 100/.test(option) && !same) {
      const d = diffs(difference);
      if (d.length >= 2) sur.width100 = [d[0], d[1]];
      rep.own.push("ширина 100: собствено доплащане");
      continue;
    }
    if (/^Height/.test(option) && !same) {
      const d = diffs(difference);
      if (d.length >= 2) sur.height = [d[0], d[1]];
      continue;
    }
    if (/^Two colours/.test(option)) {
      if (off) sur.twoColours = null;
      else if (!same && diffs(difference).length >= 2) sur.twoColours = diffs(difference) as [number, number];
      continue;
    }
    if (/^Periphery/.test(option)) {
      if (off) sur.edgeBlack = null;
      continue;
    }
    if (/^Ventilation/.test(option)) {
      if (!same) ventOf([r], sur.vent, droppedVent);
      if (/no Drop seal/i.test(note)) droppedVent.add("drop-seal");
      if (/no undercut or drop seal/i.test(note)) ["undercut", "drop-seal"].forEach((x) => droppedVent.add(x));
      continue;
    }
    if (/^Lock/.test(option)) {
      if (off || /hidden|cannot be filled/.test(all)) rep.unreliable.push(`брава: ${note.slice(0, 80)}`);
      else if (!same && diffs(difference).length) sur.lockColour = diffs(difference)[0];
      continue;
    }
    if (/^(Rebate|Side|Colours?|Options?|Option|Hinges|Gap-free sockets|Lock, |Chamfer side|Heights|Decorative trim|Application|DISCREET frame)/.test(option)) continue; // описателни или вече взети от описа и допълнението
    if (same) continue;
    rep.unparsed.push(tag);
  }
  if (!isRef) rep.inherited.push(`${rows.filter((r) => /\b(same as|as) (GRAND|SOFIA)\b/i.test(r[4] ?? "")).length} реда „като ${ref}“ в доплащанията`);
  if (doc && /Same as (GRAND|SOFIA)/i.test(section(doc, /^Frames$/)?.text ?? "")) rep.inherited.push(`каси: като ${ref}`);
  else if (!isRef && doc) rep.own.push(`каси: ${(section(doc, /^Frames$/)?.text ?? "").trim().split("\n")[0].replace(/\*\*/g, "").slice(0, 110)}`);
  if (c.line === "Optimo" && !isRef && !glassOptimo && !rows.some((r) => /^Option/.test(r[0]) && /LUSTROOM/.test(r[1]))) extras.set("lustroom", { list: diffs(find(sofiaSur, /^Option/, /LUSTROOM/)![2])[0], models: [] });
  if (isRef && c.name === "SOFIA") extras.set("lustroom", { list: diffs(find(sofiaSur, /^Option/, /LUSTROOM/)![2])[0], models: [] });

  // основната цена на крилото. Модел с няколко реда: със стъкло → безцветното е основата, другите са доплащане
  // за този модел; с мотив от едната или от двете страни → основата е двустранният (по-скъпият) ред
  const modelGlass: { model: string; id: string; list: number }[] = [];
  for (const [model, list] of leafStd) {
    const glassRows = list.filter((x) => /^glass\b/i.test(x.note));
    if (list.length > 1 && glassRows.length === list.length) {
      const base = Math.min(...list.map((x) => x.price));
      basePrice.set(model, base);
      for (const x of list) for (const g of glassIds(x.note.replace(/^glass\s*/i, ""))) modelGlass.push({ model, id: g, list: r2(x.price - base) });
    } else if (list.length > 1 && application !== null) basePrice.set(model, Math.max(...list.map((x) => x.price)));
    else {
      basePrice.set(model, Math.min(...list.map((x) => x.price)));
      if (list.length > 1) rep.unreliable.push(`крило ${model}: ${list.length} варианта в отчета; с цена е най-евтиният, другите са „при запитване“`);
    }
  }
  if (glassBaseRow) {
    // крилото с основния комплект (без заключване, инокс) по модели, ширина 80
    const part = /Models at width 80[^:]*:([^\n]*)/.exec(glassText)?.[1].split(/\b01 at width 100/)[0] ?? "";
    for (const piece of part.split(";")) {
      const m = /^\s*((?:\d\d(?:,\s*)?)+)\s*€/.exec(piece);
      const price = euros(piece)[0];
      if (m && price !== undefined) for (const model of m[1].split(",").map((x) => x.trim()).filter(Boolean)) if (c.models.includes(model)) basePrice.set(model, price);
    }
  }
  for (const model of c.models) {
    const price = basePrice.get(model);
    if (price !== undefined && !wholeAsk) {
      add("leaf", "base", [cond("model", modelId(c, model))], price);
      rep.priced++;
    } else rep.unpricedModels.push(model);
  }
  if (wholeAsk) continue;
  for (const g of modelGlass) {
    add("leaf", "surcharge", [here, cond("model", modelId(c, g.model)), cond("glass", g.id)], g.list, "glass");
    if (!glass.has(g.id)) glass.set(g.id, null);
  }
  // GRAND: доплащането за черно стъкло е от част 1; част 2 го повтаря в проверката на сборовете
  if (c.name === "GRAND") {
    const black = /black glass \+€ (\d+,\d\d)/.exec(section(grand, /^7\. Additivity/)!.text);
    if (black) {
      for (const g of glassIds("colourless")) glass.set(g, 0);
      for (const g of glassIds("free black")) glass.set(g, Number(black[1].replace(",", ".")));
    }
  }

  // крилото: доплащанията
  const leaf = (param: ParamId, option: string, list: number | undefined, extra: Cond[] = []) => list !== undefined && add("leaf", "surcharge", [here, cond(param, option), ...extra], list, param);
  const frame = (param: ParamId, option: string, list: number | undefined) => list !== undefined && add("frame", "surcharge", [here, cond(param, option)], list, param);
  for (const w of ["60", "70", "80", "90"]) {
    leaf("width", w, 0);
    frame("width", w, 0);
  }
  leaf("width", "100", sur.width100[0]);
  frame("width", "100", sur.width100[1]);
  leaf("height", "standard", 0);
  frame("height", "standard", 0);
  for (const h of ["minus2", "minus4", "minus6"]) {
    leaf("height", h, sur.height[0]);
    frame("height", h, sur.height[1]);
  }
  leaf("colourMode", "one", 0);
  frame("colourMode", "one", 0);
  if (sur.twoColours) {
    leaf("colourMode", "two", sur.twoColours[0]);
    frame("colourMode", "two", sur.twoColours[1]);
  } else {
    rule("colourMode", [here], { allow: ["one"] }, "Тази колекция е само в един цвят");
    rep.own.push("два цвята: не се предлагат");
  }
  if (sur.edgeBlack !== null) {
    leaf("edge", "match", 0);
    leaf("edge", "black", sur.edgeBlack);
  }
  leaf("ventilation", "none", 0);
  for (const [id, list] of sur.vent) if (!droppedVent.has(id)) leaf("ventilation", id, list);
  const noVent = VENT.map(([, id]) => id).filter((id) => droppedVent.has(id) || !sur.vent.has(id));
  if (noVent.length) rule("ventilation", [here], { deny: noVent }, "Не се предлага за тази колекция");
  for (const [fn] of LOCK_FN) {
    add("leaf", "surcharge", [here, SWING, cond("lockFunction", fn)], 0, "lockFunction");
    if (!glassCol) for (const [f] of FINISH) leaf("lock", `${fn}-${f}`, f === "chrome" ? 0 : sur.lockColour);
  }
  if (glassBaseRow) {
    const base = euros(glassBaseRow[1])[0];
    for (const r of glassSets) {
      const fn = /OSZCZ/.test(r[0]) ? "none" : /WC/.test(r[0]) ? "wc" : /CYLINDER/.test(r[0]) ? "cylinder" : null;
      const finish = /Black/i.test(r[0]) ? "black" : "inox";
      const price = euros(r[1])[0];
      if (!fn || price === undefined) continue;
      // черният комплект за патрон излиза много по-скъп от останалите: по решение на собственика е „при запитване“
      if (fn === "cylinder" && finish === "black") {
        rep.unreliable.push("комплект за секретен патрон, черен: цената е извън реда на останалите → цена при запитване до потвърждение");
        continue;
      }
      leaf("lock", `${fn}-${finish}`, r2(price - base));
    }
    rule("lock", [here], { allow: [...GLASS_LOCKS, "none-black", "wc-black", "cylinder-black"] }, "Стъклената врата е с комплект обков CLASSIC Slim: инокс или черен");
    rule("lockFunction", [here], { deny: ["key"] }, "За стъклена врата няма комплект с обикновен ключ");
    if (/3-pack/.test(glassText)) rep.own.push("панти CLASSIC Slim 3 бр.: има доплащане в отчета, но не са избор в конфигуратора → уточнява се при запитване");
  }
  for (const [g, list] of glass) if (list !== null) leaf("glass", g, list);
  if (glass.size) rule("glass", [here], { allow: [...glass.keys()] }, "Това стъкло не се предлага за колекцията");
  for (const [id, e] of extras) {
    add("leaf", "surcharge", [here, cond("extras", id)], e.list, "extras");
    if (e.models.length) rule("extras", [cond("model", ...c.models.filter((m) => !e.models.includes(m)).map((m) => modelId(c, m)))], { deny: [id] }, `Предлага се само за ${e.models.join(", ")}`);
    // LUSTROOM при Premium е опция на системата Magic
    if (id === "lustroom" && c.line === "Premium") rule("extras", [here, cond("construction", "swing", "slide-wall", "slide-cassette")], { deny: [id] }, "Предлага се само с плъзгане Magic");
  }
  rule("extras", [here], { allow: [...extras.keys()] }, "Не се предлага за тази колекция");
  if (stabilisers) rep.own.push("стоманени стабилизатори: в „Още настройки“");
  if (extras.has("lustroom")) rep.own.push("LUSTROOM: в „Още настройки“");
  if (application !== null) {
    leaf("application", "double", 0);
    leaf("application", "one-side", application);
  }

  // остъклени ли са моделите: по описанието в каталога на сайта; без описание стъклото се предлага с бележка
  const noteOf = (m: string) => (leafStd.get(m) ?? []).map((x) => x.note).join(" ");
  const glazed = c.models.filter((m) => (/glass|glazed|VSG/i.test(noteOf(m)) && !/unglazed|no glass|solid/i.test(noteOf(m))) || (!/solid|unglazed|no glass/i.test(noteOf(m)) && (!hints.has(m.toUpperCase()) || /стъкл|остъкл/i.test(hints.get(m.toUpperCase())!))));
  const ownGlass = new Set(modelGlass.map((g) => g.model));
  (c as Col & { glazed?: string[] }).glazed = (ownGlass.size ? c.models.filter((m) => ownGlass.has(m)) : glass.size ? glazed : []).map((m) => modelId(c, m));
  (c as Col & { appOn?: boolean }).appOn = application !== null;
  (c as Col & { edgeOn?: boolean }).edgeOn = sur.edgeBlack !== null;

  // двукрила: второто крило струва колкото същия модел; касата е прочетена само за основния обхват
  const dbl = doc && !isRef ? section(doc, /^Double-leaf/)?.tables[0]?.rows.find((r) => /^Double swing/.test(r[0])) : undefined;
  let doubleFrame = sur.doubleFrame;
  if (dbl) {
    const plain = dbl[2].split("(")[0];
    const amounts = /× 2/.test(plain) ? [euros(plain)[0], ...euros(plain)] : euros(plain);
    if (amounts.length >= 4 && Math.abs(amounts[0] + amounts[1] + amounts[2] - amounts[3]) < 0.05) {
      doubleFrame = amounts[2];
      rep.checks.push(`двукрила 80+80: ${amounts[0]} + ${amounts[1]} + ${amounts[2]} = ${amounts[3]} ✓`);
    } else rep.unparsed.push(`двукрила: ${dbl[2].slice(0, 80)}`);
    if (/warning|strike plate/.test(dbl[2])) rep.unreliable.push("двукрила: сборът е показан с предупреждение за насрещника (цената на касата е като на еталона)");
  }
  for (const model of c.models) {
    const price = basePrice.get(model);
    if (price !== undefined) add("passive", "base", [cond("passiveModel", modelId(c, model))], price);
  }
  for (const w of ["40", "50", "60", "70", "80", "90"]) add("passive", "surcharge", [here, cond("passiveWidth", w)], 0, "passiveWidth");
  if (sur.width100[0] !== undefined) add("passive", "surcharge", [here, cond("passiveWidth", "100")], sur.width100[0], "passiveWidth");
  if (c.has.dswing && doubleFrame !== undefined) {
    const baseRange = c.line === "Optimo" ? "o-75" : "w-75";
    // касата за две крила: само с фалц, основният обхват, без крило 100 (за 100+100 порталът не дава цена)
    add("frame", "base", [here, cond("leafCount", "double"), cond("frameType", "adjustable"), cond("rebate", "rebated"), cond("wallRange", baseRange), cond("width", "60", "70", "80", "90"), cond("passiveWidth", "60", "70", "80", "90", ...(c.line === "Premium" ? ["40", "50"] : []))], doubleFrame);
  }

  // плъзгаща: крилото е по-скъпо; системите са на еталона, освен ако отчетът на колекцията даде други
  const sysPrices = new Map([...refSystems.get(c.line)!].map(([k, v]) => [k, [...v] as [number?, number?]]));
  if (c.line === "Premium") for (const id of ["rails", "loft-glass", "loft-wood", "gk100-pw", "gk125-pw", "magic-skirting", "magic-plain"]) sysPrices.set(id, sysPrices.get(id) ?? []);
  let slidingLeaf = sur.slidingLeaf;
  const slideRows = (doc && !isRef ? section(doc, /^Double-leaf/)?.tables[0]?.rows : undefined) ?? [];
  const firstModel = basePrice.get(c.slidingOnly[0] ?? c.models[0]);
  // отчетът може да е мерил плъзгащите с черно стъкло на крилото (пише го в таблицата): тогава основата е с него
  const blackBasis = slideRows.some((r) => /black glass/.test(r.join(" ")));
  for (const r of slideRows) {
    const plain = (r[2] ?? "").split("(run")[0];
    const text = `${r[0]} ${r[1]} ${plain}`;
    const kind = /Magic/i.test(r[0]) ? "magic" : /cassette/i.test(r[0]) ? "cassette" : /wall-mounted/i.test(r[0]) ? "wall" : null;
    if (!kind) continue;
    const double = /^Double/.test(r[0]);
    // „under / without skirting board“: двете системи Magic в един ред
    const names = kind === "magic" && /under \/ without skirting/.test(text) ? SYSTEMS.filter((s) => s.kind === "magic") : SYSTEMS.filter((s) => s.kind === kind && s.re.test(text));
    if (shaky(text) || !names.length) {
      if (names.length || /n\/a|not offered|unreliable|⚠/.test(text)) rep.unreliable.push(`плъзгаща ${r[0].slice(0, 50)}: ${plain.slice(0, 70)}`);
      for (const s of SYSTEMS.filter((x) => x.kind === kind)) if (!names.includes(s) && /only|other .* n\/a|not offered/i.test(text) && sysPrices.has(s.id)) sysPrices.get(s.id)![double ? 1 : 0] = undefined;
      if (shaky(text)) for (const s of names) if (sysPrices.has(s.id)) sysPrices.get(s.id)![double ? 1 : 0] = undefined;
      continue;
    }
    // „€ лист + € система … → € сбор“: сумите преди стрелката, сборовете след нея
    const [before, after] = text.split("→");
    const a = euros(before);
    const totals = euros(after ?? "");
    // редът може да е четен с черно стъкло на крилото: тогава основата е с доплащането за него
    const first = firstModel === undefined ? undefined : r2(firstModel + (blackBasis ? (glass.get("black") ?? 0) : 0));
    if (!double && first !== undefined && a.length && kind === "wall") {
      const leafShown = a.find((x) => x > first && x - first < 60);
      if (leafShown !== undefined) slidingLeaf = r2(leafShown - first);
    }
    const sys = a.filter((x) => !(first !== undefined && slidingLeaf !== undefined && Math.abs(x - (first + slidingLeaf)) < 0.02) && !totals.includes(x));
    names.forEach((s, i) => {
      const price = sys.length === names.length ? sys[i] : sys.length === 1 ? sys[0] : undefined;
      if (price === undefined) return;
      const slot = sysPrices.get(s.id) ?? [];
      const expect = first !== undefined && slidingLeaf !== undefined ? r2((double ? 2 : 1) * (first + slidingLeaf) + price) : undefined;
      const total = totals.length === names.length ? totals[i] : totals[0];
      if (expect !== undefined && total !== undefined && Math.abs(expect - total) > 0.05) {
        rep.unreliable.push(`плъзгаща ${s.id}${double ? " двукрила" : ""}: ${expect} ≠ показаното ${total} → цена при запитване`);
        slot[double ? 1 : 0] = undefined;
      } else {
        slot[double ? 1 : 0] = price;
        if (total !== undefined) rep.checks.push(`плъзгаща ${s.id}${double ? " ×2" : ""}: сбор ${total} ✓`);
      }
      sysPrices.set(s.id, slot);
    });
  }
  if (glassCol) {
    for (const slot of sysPrices.values()) slot[0] = slot[1] = undefined;
    rep.unreliable.push("плъзгащи системи: сборовете са показани с грешка за бравата, а двукрилата е означена като ненадеждна → цена при запитване");
  }
  // WENUS: по решение на собственика с цена е само LOFT WOOD
  if (c.name === "WENUS") {
    for (const [id, slot] of sysPrices) if (id !== "loft-wood") slot[0] = slot[1] = undefined;
    rep.unreliable.push("плъзгащи системи: с цена е само LOFT WOOD; останалите са „цена при запитване“");
  }
  if (constructions.length > 1) {
    rep.own.push(`плъзгащо крило: ${slidingLeaf === undefined ? "без цена" : slidingLeaf !== undefined && Math.abs(exact(slidingLeaf) - exact(refSur[c.line].slidingLeaf ?? NaN)) < 0.001 ? `доплащане като ${ref}` : "собствено доплащане"}`);
    add("leaf", "surcharge", [here, cond("construction", "swing")], 0, "construction");
    for (const [, id] of SLIDING_KIND) if (constructions.includes(id) && slidingLeaf !== undefined) add("leaf", "surcharge", [here, cond("construction", id)], slidingLeaf, "construction");
    // второто крило на двукрила плъзгаща врата е със същото доплащане („Follow-up 2“: сборовете по ширина)
    add("passive", "surcharge", [here, cond("construction", "swing")], 0, "construction");
    for (const [, id] of SLIDING_KIND) if (id !== "slide-magic" && constructions.includes(id) && slidingLeaf !== undefined) add("passive", "surcharge", [here, cond("construction", id)], slidingLeaf, "construction");
    if (c.line === "Optimo") {
      for (const [fn, list] of pulls) add("leaf", "surcharge", [here, cond("construction", "slide-wall", "slide-cassette"), cond("lockFunction", fn)], list, "lockFunction");
      // Magic на Optimo е само с дръжка, без кука за заключване (отчетът на SOFIA)
      if (magic) {
        add("leaf", "surcharge", [here, cond("construction", "slide-magic"), cond("lockFunction", "none")], 0, "lockFunction");
        rule("lockFunction", [here, cond("construction", "slide-magic")], { allow: ["none"] }, "Magic е без заключване, само с дръжка");
      }
    }
    else {
      add("leaf", "surcharge", [here, cond("construction", "slide-wall", "slide-cassette", "slide-magic"), cond("lockFunction", "none")], 0, "lockFunction");
      if (!glassCol) {
        const SLIDE = cond("construction", "slide-wall", "slide-cassette");
        for (const [fn, byFinish] of slideLocks) {
          if (fn !== "none") add("leaf", "surcharge", [here, SLIDE, cond("lockFunction", fn)], 0, "lockFunction");
          for (const [f, list] of byFinish) if (!Number.isNaN(list)) add("leaf", "surcharge", [here, cond("construction", "slide-wall", "slide-cassette", ...(fn === "none" ? ["slide-magic"] : [])), cond("lock", `${fn}-${f}`)], list, "lock");
        }
        rule("lock", [here, cond("construction", "slide-wall", "slide-cassette", "slide-magic")], { deny: LOCK_FN.map(([fn]) => `${fn}-white`) }, "Бялото не се предлага за плъзгаща врата");
      }
      // Magic: само деветте дръжки (без доплащане), без кука за заключване
      if (magic) rule("lockFunction", [here, cond("construction", "slide-magic")], { allow: ["none"] }, "Magic е без заключване, само с дръжка");
    }
    // Magic се предлага за ширини 70–100 („Follow-up 2“)
    if (magic) rule("width", [here, cond("construction", "slide-magic")], { deny: ["60"] }, "Magic се предлага за ширина от 70 до 100 см");
    // системата и касетата не зависят от ширината на крилото („Follow-up 2“). Двукрила: с цена са еднаквите крила
    // 60–90; 100+100 и двукрилата LOFT GLASS са ненадеждни в портала (без код за ширина) → цена при запитване
    for (const [id, [one, two]] of sysPrices) {
      if (one !== undefined) add("sliding", "base", [here, cond("slidingSystem", id), cond("leafCount", "single")], one);
      if (two !== undefined && id !== "loft-glass") for (const w of ["60", "70", "80", "90"]) add("sliding", "base", [here, cond("slidingSystem", id), cond("leafCount", "double"), cond("width", w), cond("passiveWidth", w)], two);
    }
  } else add("leaf", "surcharge", [here, cond("construction", "swing")], 0, "construction");
  const kinds = SLIDING_KIND.filter(([key]) => c.has[key]).map(([, , kind]) => kind);
  const noSys = SYSTEMS.filter((s) => !kinds.includes(s.kind)).map((s) => s.id);
  if (noSys.length && constructions.length > 1) rule("slidingSystem", [here], { deny: noSys }, "Не се предлага за тази колекция");
  if (!c.has.dwall && !c.has.dcassette && constructions.length > 1) rule("leafCount", [here, cond("construction", "slide-wall", "slide-cassette", "slide-magic")], { allow: ["single"] }, "Плъзгащата врата от тази колекция е само еднокрила");

  // проверките за сбор от отчета: сметнати наново през ядрото на конфигуратора в края
}

/* общи правила */
rule("lock", [cond("collection", ...cols.filter((c) => c.name !== "GLASS").map((c) => c.id))], { deny: GLASS_LOCKS }, "Този обков е само за стъклени врати");
rule("leafCount", [cond("construction", "slide-magic")], { allow: ["single"] }, "Magic е само за еднокрила врата");
rule("frameType", [cond("rebate", "discreet-in", "discreet-out")], { allow: ["discreet"] }, "Скритото крило върви със скрита каса DISCREET");
rule("frameType", [cond("rebate", "rebated", "flush", "glass")], { deny: ["discreet"] }, "Скритата каса е за скрито крило");
rule("frameType", [cond("rebate", "reversible")], { allow: ["adjustable"] }, "Обръщаемото крило върви само с регулируема каса");
rule("frameType", [cond("leafCount", "double")], { allow: ["adjustable"] }, "За двукрила врата касата е регулируема");
rule("hinges", [cond("rebate", "rebated", "glass")], { allow: ["std3"] }, "Вратата с фалц е със стандартни панти");
rule("hinges", [cond("rebate", "flush", "reversible")], { allow: ["hidden3d"] }, "Вратата без фалц е със скрити панти");
rule("hinges", [cond("rebate", "discreet-in", "discreet-out"), cond("collection", ...O)], { allow: ["discreet2", "discreet3"] }, "Скритата каса е със свои панти");
rule("hinges", [cond("rebate", "discreet-in", "discreet-out"), cond("collection", ...P)], { allow: ["discreet2", "discreet3", "discreet4"] }, "Скритата каса е със свои панти");
rule("wallRange", [cond("collection", ...O)], { allow: oRanges.map((x) => x.id) }, "Обхватът е за друга каса");
rule("wallRange", [cond("collection", ...P), cond("rebate", "rebated", "glass")], { allow: wRanges.map((x) => x.id) }, "Обхватът е за друга каса");
rule("wallRange", [cond("collection", ...P), cond("rebate", "flush", "reversible")], { allow: mRanges.map((x) => x.id) }, "Обхватът е за друга каса");
rule("passiveWidth", [cond("collection", ...O), SWING], { deny: [] }, "");
rules.pop();
rule("handleModel", [cond("collection", ...O)], { allow: ["none", ...params.handleModel.filter((h) => h.group === "Optimo" || h.group === "Premium").map((h) => h.id)] }, "");
rules.pop();
for (const range of [...oRanges, ...wRanges, ...mRanges]) opt("wallRange", { id: range.id, label: `${range.min}–${range.max} мм`, range: { min: range.min, max: range.max }, ...(range.letter ? { mfrLabel: `${range.letter} ${range.min}-${range.max}` } : {}) });

const glazedAll = cols.flatMap((c) => (c as Col & { glazed?: string[] }).glazed ?? []);
applies.push({ param: "glass", when: [cond("model", ...glazedAll)] });
applies.push({ param: "application", when: [cond("collection", ...cols.filter((c) => (c as Col & { appOn?: boolean }).appOn).map((c) => c.id))] });
applies.push({ param: "edge", when: [cond("collection", ...cols.filter((c) => (c as Col & { edgeOn?: boolean }).edgeOn).map((c) => c.id))] });
applies.push({ param: "wallRange", when: [cond("frameType", "adjustable")] });
applies.push({ param: "architrave", when: [cond("frameType", "adjustable", "fixed")] });

/**
 * Сливане на редове, които се различават само по едно условие (същият ред, цена и останали условия): списъците
 * му се обединяват. Смисълът е същият („или“ по едно измерение), а наборът за браузъра става няколко пъти по-малък.
 */
function compact(rows: PriceRow[]): PriceRow[] {
  let out = rows.map((r) => ({ ...r, when: r.when.map((c) => ({ param: c.param, in: [...c.in] })) }));
  for (let pass = 0; pass < 6; pass++) {
    const before = out.length;
    for (const dim of [...new Set(out.flatMap((r) => r.when.map((c) => c.param)))]) {
      const groups = new Map<string, PriceRow>();
      const next: PriceRow[] = [];
      for (const r of out) {
        const own = r.when.find((c) => c.param === dim);
        if (!own) {
          next.push(r);
          continue;
        }
        const rest = r.when.filter((c) => c.param !== dim).map((c) => `${c.param}=${[...c.in].sort().join(",")}`).sort().join(";");
        const key = `${r.line}|${r.kind}|${r.param ?? ""}|${r.list}|${rest}`;
        const seen = groups.get(key);
        if (seen) {
          const target = seen.when.find((c) => c.param === dim)!;
          for (const v of own.in) if (!target.in.includes(v)) target.in.push(v);
        } else {
          groups.set(key, r);
          next.push(r);
        }
      }
      out = next;
    }
    if (out.length === before) break;
  }
  return out.map((r, i) => ({ ...r, id: `r${i + 1}` }));
}
const rawRows = prices.length;
prices.splice(0, prices.length, ...compact(prices));

for (const p of ["colour2", "passiveModel"] as ParamId[]) params[p] ??= [];
params.glass ??= [];

const net: DoorDataset = {
  schema: "m2.door-configurator",
  version: 1,
  id: `baranski-${new Date().toISOString().slice(0, 10)}`,
  updatedAt: new Date().toISOString().slice(0, 10),
  demo: false,
  manufacturer: "Barański",
  collections,
  params,
  defaults: { leafCount: "single", construction: "swing", colourMode: "one", height: "standard", ventilation: "none", edge: "match", frameType: "adjustable", frameColour: "match", architrave: "std-a", application: "double", glass: "clear" },
  applies,
  rules,
  // правилата идват от портала на производителя: изборите са потвърдени, без бележка „уточнява се при запитване“
  coverage: paramIds.map((param) => ({ param })),
  pricing: {
    currency: "EUR",
    coefficient: COEFFICIENT,
    vatRate: VAT,
    provisional: false,
    priced: {
      leaf: ["construction", "width", "height", "colourMode", "edge", "glass", "ventilation", "lockFunction", "lock", "application", "extras"],
      passive: ["passiveWidth", "construction"],
      frame: ["width", "height", "colourMode", "architrave"],
      sliding: [],
      handle: [],
    },
  },
  prices,
} as DoorDataset;

function checked(raw: unknown, name: string): DoorDataset {
  const result = validateDataset(raw);
  if (!result.ok) {
    console.error(`${name}: ${result.errors.length} грешки\n- ${result.errors.slice(0, 25).join("\n- ")}`);
    process.exit(1);
  }
  return result.dataset;
}
const netDs = checked(net, "нетният набор");
/** Наборът за сайта: крайни цени (нето × надценка × ДДС, до четвъртия знак, за да е закръглянето същото), без кодове */
const publicRaw = {
  ...net,
  pricing: { ...net.pricing, coefficient: 1, vatRate: 0 },
  prices: prices.map((row) => {
    const out: PriceRow = { ...row, list: Number((row.list * COEFFICIENT * (1 + VAT)).toFixed(4)) };
    delete out.code;
    return out;
  }),
  params: Object.fromEntries(
    Object.entries(params).map(([k, list]) => [
      k,
      list.map((option) => {
        const out: DoorOption = { ...option };
        delete out.code;
        delete out.mfrLabel;
        return out;
      }),
    ]),
  ),
};
const publicDs = checked(publicRaw, "наборът за сайта");

/* ───────────────────────── проверка на сборовете от отчетите ───────────────────────── */

interface Step {
  re: RegExp;
  apply: (s: DoorState, c: Col, m: RegExpExecArray) => DoorState;
}
const pick = (ds: DoorDataset, s: DoorState, param: ParamId, id: string) => choose(ds, s, param, id);
const checksOut: string[] = [];
let checksOk = 0;
let checksOff = 0;
let checksSkipped = 0;
const cents = (ds: DoorDataset, s: DoorState) => priceSummary(ds, s, true);
const STEPS: Step[] = [
  { re: /width 100/i, apply: (s) => pick(netDs, s, "width", "100") },
  { re: /DELUX/, apply: (s) => pick(netDs, s, "architrave", "delux") },
  { re: /P4S/, apply: (s) => pick(netDs, s, "architrave", "p4s-2") },
  { re: /drop seal/i, apply: (s) => pick(netDs, s, "ventilation", "drop-seal") },
  { re: /black lock|lock OSZZ/i, apply: (s) => pick(netDs, pick(netDs, s, "lockFunction", "none"), "lock", "none-black") },
  { re: /two colours/i, apply: (s) => pick(netDs, s, "colourMode", "two") },
  { re: /height -2 cm|H1 - 2 cm/i, apply: (s) => pick(netDs, s, "height", "minus2") },
  { re: /Black ABS/i, apply: (s) => pick(netDs, s, "edge", "black") },
  { re: /at ([A-Z]) \d+-\d+|([A-Z]) \d{3}-\d{3}(?! Moisture)/, apply: (s, c, m) => {
      const letter = m[1] ?? m[2];
      const range = (c.line === "Optimo" ? oRanges : wRanges).find((x) => x.letter === letter);
      return range ? setWall(netDs, s, range.min + 5) : s;
    } },
  { re: /steel (leaf )?stabilisers/i, apply: (s) => ({ ...s, extras: [...s.extras, "stabilisers"] }) },
  { re: /mirrors on both sides/i, apply: (s) => ({ ...s, extras: [...s.extras, "mirror-full-2"] }) },
  { re: /black glass|free black/i, apply: (s) => pick(netDs, s, "glass", "black") },
  { re: /graphite/i, apply: (s) => pick(netDs, s, "glass", "graphite") },
  { re: /^handle drilling$/i, apply: (s) => s },
  { re: /^left$/i, apply: (s) => pick(netDs, s, "side", "left") },
  { re: /^band$/i, apply: (s) => s },
];
/** части от описанието, които проверката не може да възпроизведе: тогава сборът се пропуска, не се нагажда */
const BEYOND = /Moisture|mirror(?!s on both)|LUSTROOM|framed|chamfer|application|sandblast|slit|FIX|PORTAL|elongated|gap-free|reversible|discreet|sliding|cassette|H\d\b|\+ B\.|\+ A\.|B\.2 \+/i;

for (const c of cols) {
  if (!c.file) continue;
  const doc = readDoc(c.file);
  const rep = reports.find((r) => r.id === c.id)!;
  const glassSetRows = c.name === "GLASS" ? (section(doc, /^GLASS lock field/)?.tables[0]?.rows ?? []) : [];
  // GLASS: старите сборове са четени с грешката за бравата; проверяват се пълните комплекти от „Follow-up 2“
  const table = glassSetRows.length ? undefined : section(doc, /Additivity/)?.tables[0];
  for (const r of glassSetRows) {
    const fn = /OSZCZ/.test(r[0]) ? "none" : /WC/.test(r[0]) ? "wc" : /CYLINDER/.test(r[0]) ? "cylinder" : null;
    const total = euros(r[4])[0];
    if (!fn || total === undefined) continue;
    const what = `комплект CLASSIC Slim: ${r[0].slice(0, 50)}`;
    let state = pick(netDs, initialState(netDs), "model", modelId(c, "01"));
    state = pick(netDs, pick(netDs, pick(netDs, state, "width", "80"), "rebate", "glass"), "lockFunction", fn);
    state = c.line === "Premium" ? pick(netDs, state, "frameType", "fixed") : setWall(netDs, state, 80);
    state = pick(netDs, state, "lock", `${fn}-${/Black/i.test(r[0]) ? "black" : "inox"}`);
    const sumNet = cents(netDs, state);
    if (sumNet.mode !== "priced" || sumNet.perDoorCents === null) {
      checksSkipped++;
      rep.checks.push(`${what}: в набора част от комплекта е „цена при запитване“`);
      continue;
    }
    const want = Math.round(Number((exact(total) * COEFFICIENT * (1 + VAT) * 100).toFixed(4)));
    const off = sumNet.perDoorCents - want;
    if (off === 0) checksOk++;
    else checksOff++;
    const line = `${c.name} (${c.line}): ${what}: ${off === 0 ? "точно" : `${off > 0 ? "+" : ""}${off} ст.`}`;
    checksOut.push(line);
    rep.checks.push(line);
  }
  // еталоните: комплектите на плъзгащите по ширина от „Follow-up 2“
  if (c.name === (c.line === "Optimo" ? "SOFIA" : "GRAND")) {
    for (const r of slidingByWidth(doc)) {
      if (shaky(r.join(" "))) continue;
      const kind = /Magic/i.test(r[0]) ? "magic" : /cassette/i.test(r[0]) ? "cassette" : "wall";
      const double = /^Double/.test(r[0]);
      const names = kind === "magic" ? SYSTEMS.filter((x) => x.kind === "magic") : r[3].split("/").map((x) => SYSTEMS.find((y) => y.kind === kind && y.re.test(x.trim())));
      const totals = euros(r[5]);
      const widths = [...r[1].matchAll(/\d{2,3}(?!\*)/g)].map((m) => m[0]);
      for (const w of [...new Set(double ? [widths[0], widths[widths.length - 1]] : widths)]) {
        names.forEach((sys, i) => {
          if (!sys || (double && sys.id === "loft-glass")) return;
          const total = totals.length === names.length ? totals[i] : totals[0];
          let state = pick(netDs, initialState(netDs), "model", modelId(c, c.models[0]));
          state = pick(netDs, pick(netDs, state, "width", w), "construction", kind === "magic" ? "slide-magic" : kind === "cassette" ? "slide-cassette" : "slide-wall");
          state = pick(netDs, pick(netDs, state, "slidingSystem", sys.id), "lockFunction", "none");
          if (double) state = pick(netDs, pick(netDs, pick(netDs, state, "leafCount", "double"), "passiveModel", modelId(c, c.models[0])), "passiveWidth", w);
          const what = `плъзгаща ${sys.id}${double ? ` двукрила ${w}+${w}` : ` ${w}`}`;
          const sumNet = cents(netDs, state);
          if (state.values.slidingSystem !== sys.id || state.values.width !== w || sumNet.mode !== "priced" || sumNet.perDoorCents === null || total === undefined) {
            checksSkipped++;
            rep.checks.push(`${what}: не се възпроизвежда (в набора не е избираема или част от комплекта е „при запитване“)`);
            return;
          }
          const off = sumNet.perDoorCents - Math.round(Number((exact(total) * COEFFICIENT * (1 + VAT) * 100).toFixed(4)));
          if (off === 0) checksOk++;
          else checksOff++;
          const line = `${c.name}: ${what}: ${off === 0 ? "точно" : `${off > 0 ? "+" : ""}${off} ст.`}`;
          checksOut.push(line);
          rep.checks.push(line);
        });
      }
    }
  }
  // GRAND: пълният комплект Reversible със сиви панти („Follow-up 2“, т. 5)
  if (c.name === "GRAND") {
    const grey = (section(doc, /^5\. Reversible complete set/)?.tables[0]?.rows ?? []).find((r) => /grey|SZARY/i.test(r[0]));
    const total = grey ? euros(grey[2])[0] : undefined;
    if (total !== undefined) {
      let state = pick(netDs, initialState(netDs), "model", modelId(c, c.models[0]));
      state = setWall(netDs, pick(netDs, pick(netDs, pick(netDs, state, "width", "80"), "rebate", "reversible"), "lockFunction", "none"), 80);
      const sumNet = cents(netDs, state);
      const off = sumNet.mode === "priced" && sumNet.perDoorCents !== null ? sumNet.perDoorCents - Math.round(Number((exact(total) * COEFFICIENT * (1 + VAT) * 100).toFixed(4))) : null;
      if (off === 0) checksOk++;
      else if (off === null) checksSkipped++;
      else checksOff++;
      const line = `${c.name}: комплект Reversible, сиви панти: ${off === 0 ? "точно" : off === null ? "част от комплекта е „при запитване“" : `${off > 0 ? "+" : ""}${off} ст.`}`;
      checksOut.push(line);
      rep.checks.push(line);
    }
  }
  let prevParts: string[] = [];
  for (const r of table?.rows ?? []) {
    const what = r[0].replace(/^[a-d]\.\s*/, "");
    const sameAs = /same additions/.test(what);
    const shown = euros(r[2])[0];
    const first = /^([A-Z]\.\d+(?:\.[A-Z])?|\d{2})\b/.exec(what)?.[1] ?? c.models[0];
    const own = what.replace(/\((black glass)[^)]*\)/, "+ $1").replace(/\s*\([^)]*\)/g, "").replace(/^([A-Z]\.\d+(?:\.[A-Z])?|\d{2})\s*(plain)?\s*\+?/, "").split(/\s*\+\s*|,\s*/).map((p) => p.trim()).filter(Boolean);
    const parts = sameAs ? [...own.filter((p) => !/same additions/.test(p)), ...prevParts] : own;
    if (!sameAs) prevParts = own;
    let state = initialState(netDs);
    const model = modelId(c, c.models.includes(first) ? first : c.models[0]);
    state = pick(netDs, state, "model", model);
    state = pick(netDs, state, "colour", netDs.params.colour.find((x) => rules.find((k) => k.param === "colour" && k.when[0].in[0] === c.id)?.allow?.includes(x.id))?.id ?? "");
    state = pick(netDs, pick(netDs, pick(netDs, state, "width", "80"), "rebate", c.rebates.includes("rebated") ? "rebated" : c.rebates[0]), "lockFunction", "none");
    state = setWall(netDs, state, 80);
    let beyond = parts.find((p) => BEYOND.test(p) && !STEPS.some((st) => st.re.test(p)));
    for (const part of parts) {
      const steps = STEPS.filter((st) => st.re.test(part));
      for (const step of steps) state = step.apply(state, c, step.re.exec(part)!);
      if (!steps.length && !beyond && !/^(same additions.*|plain)$/i.test(part)) beyond = part;
    }
    if (beyond) {
      checksSkipped++;
      rep.checks.push(`сбор „${what.slice(0, 70)}“: не се възпроизвежда автоматично („${beyond.slice(0, 40)}“ не е в набора)`);
      continue;
    }
    const sumNet = cents(netDs, state);
    const sumPublic = cents(publicDs, state);
    if (sumNet.mode !== "priced" || sumNet.perDoorCents === null || sumPublic.mode !== "priced") {
      checksSkipped++;
      rep.checks.push(`сбор „${what.slice(0, 70)}“: в набора част от комплекта е „цена при запитване“`);
      continue;
    }
    const want = Math.round(Number((exact(shown) * COEFFICIENT * (1 + VAT) * 100).toFixed(4)));
    const off = sumNet.perDoorCents - want;
    const same = sumPublic.perDoorCents === sumNet.perDoorCents;
    if (off === 0 && same) checksOk++;
    else checksOff++;
    const line = `сбор „${what.slice(0, 70)}“: отчет € ${shown.toFixed(2)} × ${FACTOR} = ${(want / 100).toFixed(2)}; конфигуратор ${(sumNet.perDoorCents / 100).toFixed(2)} (${off === 0 ? "точно" : `${off > 0 ? "+" : ""}${off} ст.`})${same ? "" : " ⚠ наборът за сайта дава друго"}`;
    rep.checks.push(line);
    checksOut.push(`${c.name}: ${line}`);
  }
}

/* ───────────────────────── запис ───────────────────────── */

mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, "baranski-net.json"), `${JSON.stringify(netDs)}\n`);
writeFileSync(path.join(OUT, "public.json"), `${JSON.stringify(publicDs)}\n`);

const md: string[] = [`# Внасяне на ценовите отчети за вратите`, "", `Набор: ${net.id}. Колекции: ${cols.length}. Модели: ${params.model.length}. Ценови редове: ${prices.length}. Правила: ${rules.length}.`, `Формула: нето × ${COEFFICIENT} × ${1 + VAT} = × ${(COEFFICIENT * (1 + VAT)).toFixed(2)}.`, "", "## Общо", "", ...general.map((g) => `- ${g}`), ...handleNotes.map((g) => `- Дръжки: ${g}`), "", `## Проверка на сборовете от отчетите (× ${FACTOR})`, "", `Възпроизведени: ${checksOk}. С разлика: ${checksOff}. Невъзпроизводими автоматично: ${checksSkipped}.`, "", ...checksOut.map((x) => `- ${x}`), "", "## По колекции", ""];
for (const r of reports) {
  md.push(`### ${r.label} (${r.line})${r.file ? "" : " — няма отчет"}`, "", `- Модели: ${r.models}; с цена: ${r.priced}; без цена: ${r.unpricedModels.length}${r.unpricedModels.length ? ` (${r.unpricedModels.join(", ")})` : ""}`);
  if (r.inherited.length) md.push(`- Наследено: ${r.inherited.join("; ")}`);
  if (r.own.length) md.push(`- Собствено: ${r.own.join("; ")}`);
  if (r.unreliable.length) md.push(`- Цена при запитване: ${r.unreliable.join("; ")}`);
  if (r.unparsed.length) md.push(`- Неразчетени редове (без цена): ${r.unparsed.join("; ")}`);
  if (r.checks.length) md.push(...r.checks.map((x) => `- Проверка: ${x}`));
  md.push("");
}
writeFileSync(path.join(OUT, "prices-report.md"), md.join("\n"));

const pricedModels = reports.reduce((n, r) => n + r.priced, 0);
console.log(`Наборът е записан в .door-data (извън git): ${cols.length} колекции, ${params.model.length} модела (${pricedModels} с цена), ${prices.length} ценови реда (${rawRows} преди сливането), ${rules.length} правила.`);
console.log(`Суми извън мрежата 1/2,25 (оставени както са прочетени): ${offGrid}.`);
console.log(`Сборове от отчетите: ${checksOk} възпроизведени, ${checksOff} с разлика, ${checksSkipped} невъзпроизводими автоматично. Отчет: .door-data/prices-report.md`);
if (checksOff) process.exitCode = 2;
