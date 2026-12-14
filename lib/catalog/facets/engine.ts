/**
 * Подборът, броячите и подредбата на каталога в браузъра (DECISIONS.md № 131). Чисти функции върху редовете на
 * статичния индекс: без мрежа, без React, без каталога. Същите функции рисуват и първата (нефилтрирана) страница
 * на сървъра, затова готовата страница и браузърът винаги дават един и същ списък.
 *
 * Правилата:
 * - вътре в една група стойностите са с „или“, между групите с „и“ (група с `mode: "and"` е изключение: независими
 *   свойства като „за кухня и баня“ и „подово отопление“);
 * - филтрите на ниво вариант (тон, външен вид, цена, промоция) трябва да са изпълнени от един и същ вариант;
 * - стойност „-x“ значи „знаем, че не е x“; липсваща стойност значи „няма данни“ и се брои отделно;
 * - броят до стойност = колко серии остават, ако тя се избере при всички останали избрани групи.
 */
import { FACET_KEYS } from "./keys";
import type { FacetDef, FacetResult, FacetView, FilterState, IndexRow, IndexVariant, Recovery, Sort } from "./types";

export const PAGE_SIZE = 24;
/** групите, чиято стойност идва от пътя на страницата или стеснява обхвата: по тях се мери покритието на останалите */
const SCOPE_KEYS = new Set(["vid", "razdel", "kategoria"]);

type Params = URLSearchParams | Record<string, string | string[] | undefined>;
const read = (params: Params, key: string): string | undefined => {
  const value = params instanceof URLSearchParams ? params.get(key) : params[key];
  return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
};
const amount = (v: string | undefined) => (v && /^\d{1,6}(?:[.,]\d{1,2})?$/u.test(v) ? Number(v.replace(",", ".")) : undefined);
const SORTS: Sort[] = ["rec", "asc", "desc", "novi"];

/** мерките в адреса: кратки латински имена за най-честите, иначе самата мярка */
const UNIT_SLUGS: Record<string, string> = { area: "м²", piece: "бр.", set: "сет", meter: "м" };
export const unitSlug = (unit: string) => Object.entries(UNIT_SLUGS).find(([, value]) => value === unit)?.[0] ?? unit;
const unitOf = (slug: string | undefined) => (slug ? UNIT_SLUGS[slug] ?? slug : undefined);

export const emptyState = (): FilterState => ({ sets: {}, podredi: "rec", stranitsa: 1, bez: [] });

/** Изборът от адреса. Непознати параметри се пропускат; стойностите се проверяват срещу данните при подбора. */
export function parseState(params: Params, keys: readonly string[] = FACET_KEYS): FilterState {
  const sets: Record<string, string[]> = {};
  for (const key of keys) {
    const raw = read(params, key);
    if (!raw) continue;
    const values = [...new Set(raw.split(",").map((value) => value.trim()).filter((value) => value && !value.startsWith("-")))].slice(0, 40);
    if (values.length) sets[key] = values;
  }
  const sort = read(params, "podredi") as Sort | undefined;
  const page = Number(read(params, "stranitsa"));
  // „bez-info“ е старото име на параметъра (връзките отпреди № 131)
  const bez = (read(params, "bez") ?? read(params, "bez-info") ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  return {
    sets,
    ot: amount(read(params, "ot")),
    do: amount(read(params, "do")),
    merka: unitOf(read(params, "merka")),
    podredi: sort && SORTS.includes(sort) ? sort : "rec",
    stranitsa: Number.isInteger(page) && page > 1 ? Math.min(page, 400) : 1,
    bez,
    snimki: read(params, "snimki") === "detail" ? "detail" : undefined,
    pokazi: ((view) => (view === "kolektsii" || view === "produkti" ? view : undefined))(read(params, "pokazi")),
    tarsi: (read(params, "tarsi") ?? read(params, "q"))?.slice(0, 80),
  };
}

/** Адресът на избора: винаги в един и същ ред, за да е една връзка за един избор */
export function stateQuery(state: FilterState, textKey: "tarsi" | "q" = "tarsi", keys: readonly string[] = FACET_KEYS): string {
  const p = new URLSearchParams();
  if (state.tarsi && textKey === "q") p.set("q", state.tarsi);
  for (const key of keys) if (state.sets[key]?.length) p.set(key, state.sets[key].join(","));
  if (state.ot !== undefined) p.set("ot", String(state.ot));
  if (state.do !== undefined) p.set("do", String(state.do));
  if (state.merka && (state.ot !== undefined || state.do !== undefined)) p.set("merka", unitSlug(state.merka));
  if (state.tarsi && textKey === "tarsi") p.set("tarsi", state.tarsi);
  if (state.bez.length) p.set("bez", state.bez.join(","));
  if (state.podredi !== "rec") p.set("podredi", state.podredi);
  if (state.snimki) p.set("snimki", state.snimki);
  if (state.pokazi) p.set("pokazi", state.pokazi);
  if (state.stranitsa > 1) p.set("stranitsa", String(state.stranitsa));
  // запетаите между стойностите остават четими в адреса
  return p.toString().replaceAll("%2C", ",");
}

export const stateHref = (base: string, state: FilterState, textKey: "tarsi" | "q" = "tarsi") => {
  const query = stateQuery(state, textKey);
  return query ? `${base}?${query}` : base;
};

/** Смяна на една стойност в група: слага я или я маха. Страницата се връща на първа. */
export function toggle(state: FilterState, key: string, value: string): FilterState {
  const current = state.sets[key] ?? [];
  const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
  const sets = { ...state.sets };
  if (next.length) sets[key] = next;
  else delete sets[key];
  return { ...state, sets, bez: next.length ? state.bez : state.bez.filter((item) => item !== key), stranitsa: 1 };
}

export function clearGroup(state: FilterState, key: string): FilterState {
  if (key === "cena") return { ...state, ot: undefined, do: undefined, merka: undefined, stranitsa: 1 };
  if (key === "tarsi") return { ...state, tarsi: undefined, stranitsa: 1 };
  const sets = { ...state.sets };
  delete sets[key];
  return { ...state, sets, bez: state.bez.filter((item) => item !== key), stranitsa: 1 };
}

/** Маха всички филтри; подредбата, изгледът и заявката за търсене (на страницата за търсене) остават */
export const clearAll = (state: FilterState, keepText = false): FilterState =>
  ({ ...emptyState(), podredi: state.podredi, snimki: state.snimki, pokazi: state.pokazi, tarsi: keepText ? state.tarsi : undefined });

/** Брой активни филтри (за бутона на телефон) */
export const activeCount = (state: FilterState, textCounts = true) =>
  Object.values(state.sets).reduce((n, values) => n + values.length, 0) + Number(state.ot !== undefined || state.do !== undefined) + Number(textCounts && !!state.tarsi);

const norm = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const haystacks = new WeakMap<IndexRow, string>();
function haystack(row: IndexRow) {
  let text = haystacks.get(row);
  if (text === undefined) {
    text = norm([row.n, row.b, row.t, ...(row.f.kolektsiya ?? []), ...row.x.flatMap((v) => [v.c, v.code])].filter(Boolean).join(" "));
    haystacks.set(row, text);
  }
  return text;
}

type Verdict = "yes" | "no" | "unknown";

/** Отговорът на една група за стойностите на серия или вариант */
function verdict(def: FacetDef, selected: string[], values: string[] | undefined): Verdict {
  if (def.mode === "and") {
    let unknown = false;
    for (const value of selected) {
      if (values?.includes(value)) continue;
      if (values?.includes(`-${value}`)) return "no";
      unknown = true;
    }
    return unknown ? "unknown" : "yes";
  }
  if (!values?.length) return "unknown";
  return selected.some((value) => values.includes(value)) ? "yes" : "no";
}

interface Active {
  def: FacetDef;
  selected: string[];
  /** без данни минава (избрано „покажете и тях“) */
  lenient: boolean;
}

interface Prepared {
  series: Active[];
  variant: Active[];
  price: boolean;
  unit?: string;
  words: string[];
}

function prepare(state: FilterState, defs: FacetDef[], unit: string | undefined, fixed: Record<string, string[]> = {}): Prepared {
  const series: Active[] = [];
  const variant: Active[] = [];
  for (const def of defs) {
    const allowed = new Set(def.options.map((option) => option.v));
    const selected = (state.sets[def.key] ?? []).filter((value) => allowed.has(value));
    if (!selected.length) continue;
    (def.level === "s" ? series : variant).push({ def, selected, lenient: state.bez.includes(def.key) });
  }
  // стойностите от пътя на страницата (подкатегория със своя адрес) не се показват като избор, но важат
  for (const [key, values] of Object.entries(fixed)) {
    series.push({ def: { key: `=${key}`, label: "", level: "s", kind: "check", options: [], min: 0 }, selected: values, lenient: false });
  }
  return {
    series, variant,
    price: state.ot !== undefined || state.do !== undefined,
    unit,
    words: state.tarsi ? norm(state.tarsi).split(" ").filter(Boolean) : [],
  };
}

const valuesOf = (source: { f?: Record<string, string[]> }, def: FacetDef) => source.f?.[def.key.startsWith("=") ? def.key.slice(1) : def.key];
const priceOk = (variant: IndexVariant, state: FilterState, unit: string | undefined) =>
  !!variant.p && (!unit || variant.p[1] === unit) && variant.p[0] >= (state.ot ?? 0) && variant.p[0] <= (state.do ?? Infinity);

/** Мерките на цените в редовете, най-честата първа */
export function unitsOf(rows: IndexRow[]): string[] {
  const count = new Map<string, number>();
  for (const row of rows) for (const variant of row.x) if (variant.p) count.set(variant.p[1], (count.get(variant.p[1]) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).map(([unit]) => unit);
}

/** Вариантът за картата: избраната в панела снимка, после мостра, после какъвто има със снимка */
export function leadIndex(row: IndexRow, candidates: number[], scene = false): number {
  const of = (index: number) => row.x[index];
  return candidates.find((index) => of(index).pi && of(index).im)
    ?? candidates.find((index) => (scene ? of(index).ls ?? of(index).ld : of(index).ld) === 0)
    ?? candidates.find((index) => of(index).im)
    ?? candidates[0] ?? 0;
}

function compareRank(a: IndexRow, b: IndexRow): number {
  for (let i = 0; i < a.r.length; i++) if (a.r[i] !== b.r[i]) return a.r[i] - b.r[i];
  return a.n.localeCompare(b.n, "bg") || a.o - b.o;
}

export interface RunOptions {
  pageSize?: number;
  /** стойности от пътя на страницата: важат винаги, не са в адреса */
  fixed?: Record<string, string[]>;
  /** подреждане преди „Препоръчани“: резултатът от търсенето (по-голямо = по-напред) */
  score?: (row: IndexRow) => number;
  /** подредбата на картите по вид (настилки, плочки…) пази групите заедно при „Препоръчани“ */
  groupLayouts?: boolean;
}

/**
 * Целият подбор за един избор: списъкът за страницата, броячите до всяка стойност, групите за показване,
 * бележките „без данни“ и изходът при 0 резултата.
 */
export function run(rows: IndexRow[], defs: FacetDef[], state: FilterState, options: RunOptions = {}): FacetResult {
  const pageSize = options.pageSize ?? PAGE_SIZE;
  const units = unitsOf(rows);
  const unit = state.merka && units.includes(state.merka) ? state.merka : units[0];
  const prepared = prepare(state, defs, unit, options.fixed);
  const scan = sweep(rows, defs, state, prepared);

  const sorted = sortRows(scan.matched, state, options, unit);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const page = Math.min(state.stranitsa, pages);
  const items = sorted.slice((page - 1) * pageSize, page * pageSize);

  // покритието се мери в обхвата след избора на вид продукт: на „Смесители“ важат данните на смесителите
  const scopeActive = [...prepared.series].filter(({ def }) => SCOPE_KEYS.has(def.key) || def.key.startsWith("="));
  const scope = scopeActive.length ? rows.filter((row) => scopeActive.every((active) => verdict(active.def, active.selected, valuesOf(row, active.def)) === "yes")) : rows;
  const products = scope.reduce((n, row) => n + row.x.length, 0) || 1;
  const facets: FacetView[] = [];
  const hidden: NonNullable<FacetResult["hidden"]> = [];
  for (const def of defs) {
    let have = 0;
    const present = new Set<string>();
    for (const row of scope) {
      if (def.level === "s") {
        const values = row.f[def.key];
        if (values?.length) {
          have += row.x.length;
          for (const value of values) present.add(value);
        }
      } else for (const variant of row.x) {
        const values = variant.f?.[def.key];
        if (values?.length) {
          have++;
          for (const value of values) present.add(value);
        }
      }
    }
    const coverage = have / products;
    const selected = state.sets[def.key] ?? [];
    const shown = def.options.filter((option) => present.has(option.v) || selected.includes(option.v));
    // група с една възможност не помага на избора (освен „да/не“ свойствата); избраното винаги остава видимо
    const enough = def.mode === "and" || (def.level === "v" && def.options.length === 1) ? shown.length >= 1 : shown.length >= 2;
    if (!selected.length && (coverage < def.min || !enough)) {
      if (coverage > 0) hidden.push({ key: def.key, label: def.label, coverage });
      continue;
    }
    facets.push({ def: { ...def, options: shown }, counts: scan.counts[def.key] ?? {}, coverage });
  }

  const priced = scope.flatMap((row) => row.x).filter((variant) => variant.p && variant.p[1] === unit).map((variant) => variant.p![0]);
  const priceRange: [number, number] | undefined = priced.length ? [Math.min(...priced), Math.max(...priced)] : undefined;

  const unknown = [...scan.unknown].filter(([key]) => !state.bez.includes(key)).map(([key, count]) => ({ key, label: defs.find((def) => def.key === key)?.label ?? key, count }));

  const recovery: Recovery[] = [];
  if (!sorted.length) {
    const candidates: [string, string][] = [
      ...Object.keys(state.sets).flatMap((key) => {
        const def = defs.find((item) => item.key === key);
        return def ? [[key, def.label] as [string, string]] : [];
      }),
      ...(prepared.price ? [["cena", "Цена"] as [string, string]] : []),
      ...(state.tarsi && !options.score ? [["tarsi", `„${state.tarsi}“`] as [string, string]] : []),
    ];
    for (const [key, label] of candidates) {
      const without = clearGroup(state, key);
      const total = sweep(rows, defs, without, prepare(without, defs, unit, options.fixed), false).matched.length;
      if (total > 0) recovery.push({ key, label, total });
    }
    recovery.sort((a, b) => b.total - a.total);
  }

  return { total: sorted.length, page, pages, items, facets, units, priceRange, unknown, recovery, hidden };
}

interface Sweep {
  matched: { row: IndexRow; variants: number[] }[];
  counts: Record<string, Record<string, number>>;
  unknown: Map<string, number>;
}

/** Едно минаване през редовете: подходящите серии, броят до всяка стойност и сериите без данни за активен филтър */
function sweep(rows: IndexRow[], defs: FacetDef[], state: FilterState, prepared: Prepared, withCounts = true): Sweep {
  const matched: Sweep["matched"] = [];
  const counts: Sweep["counts"] = {};
  const unknown = new Map<string, number>();
  const seriesDefs = defs.filter((def) => def.level === "s");
  const variantDefs = defs.filter((def) => def.level === "v");
  const bump = (key: string, value: string) => {
    if (value.startsWith("-")) return;
    const group = (counts[key] ??= {});
    group[value] = (group[value] ?? 0) + 1;
  };
  const note = (key: string) => unknown.set(key, (unknown.get(key) ?? 0) + 1);
  const andSeen = (active: Active | undefined, values: string[] | undefined) =>
    !active || active.def.mode !== "and" || active.selected.every((value) => values?.includes(value) || (active.lenient && !values?.includes(`-${value}`)));

  for (const row of rows) {
    if (prepared.words.length) {
      const text = haystack(row);
      if (!prepared.words.every((word) => text.includes(word))) continue;
    }
    // групите на ниво серия, които не минават: до една е допустима (за броя на нейните стойности)
    const failed: Active[] = [];
    const lacking: Active[] = [];
    for (const active of prepared.series) {
      const answer = verdict(active.def, active.selected, valuesOf(row, active.def));
      if (answer === "yes") continue;
      if (answer === "unknown") {
        if (active.lenient) continue;
        if (active.def.unknown) lacking.push(active);
      }
      failed.push(active);
      if (failed.length > 1) break;
    }
    if (failed.length > 1 || failed.some((active) => active.def.key.startsWith("="))) continue;

    // вариантите: за всеки кои групи на ниво вариант не минават (цената е група „cena“)
    const passing: number[] = [];
    const fails: (Active | "cena")[][] = [];
    const soft: (string | undefined)[] = [];
    for (let index = 0; index < row.x.length; index++) {
      const variant = row.x[index];
      const miss: (Active | "cena")[] = [];
      let lack: string | undefined;
      for (const active of prepared.variant) {
        const answer = verdict(active.def, active.selected, variant.f?.[active.def.key]);
        if (answer === "yes" || (answer === "unknown" && active.lenient)) continue;
        if (answer === "unknown" && active.def.unknown) lack = active.def.key;
        miss.push(active);
      }
      if (prepared.price && !priceOk(variant, state, prepared.unit)) miss.push("cena");
      fails.push(miss);
      // вариантът е „без данни“ за група, когато тя е единствената, която не минава, и отговорът ѝ е „не знаем“
      soft.push(miss.length === 1 && miss[0] !== "cena" && lack === miss[0].def.key ? lack : undefined);
      if (!miss.length) passing.push(index);
    }

    if (!failed.length && passing.length) matched.push({ row, variants: passing });
    // без данни за точно един активен филтър, всичко друго минава → бележката „още N без данни за …“
    if (!failed.length && !passing.length) {
      const key = soft.find(Boolean);
      if (key) note(key);
    }
    if (failed.length === 1 && lacking.includes(failed[0]) && passing.length) note(failed[0].def.key);
    if (!withCounts) continue;

    if (!failed.length) {
      if (passing.length) for (const def of seriesDefs) {
        const active = prepared.series.find((item) => item.def.key === def.key);
        // при „и“ стойност се брои само ако серията носи и вече избраните
        if (andSeen(active, row.f[def.key])) for (const value of row.f[def.key] ?? []) bump(def.key, value);
      }
      for (const def of variantDefs) {
        const seen = new Set<string>();
        const active = prepared.variant.find((item) => item.def.key === def.key);
        for (let index = 0; index < row.x.length; index++) {
          const miss = fails[index];
          if (miss.length > 1 || (miss.length === 1 && (miss[0] === "cena" || miss[0].def.key !== def.key))) continue;
          const values = row.x[index].f?.[def.key];
          if (miss.length === 1 && def.mode === "and") continue;
          if (!andSeen(active, values)) continue;
          for (const value of values ?? []) seen.add(value);
        }
        for (const value of seen) bump(def.key, value);
      }
    } else if (passing.length) {
      const only = failed[0];
      if (only.def.mode !== "and") for (const value of row.f[only.def.key] ?? []) bump(only.def.key, value);
    }
  }
  return { matched, counts, unknown };
}

/** Цената, по която се подрежда и която картата показва: на водещия вариант сред подходящите */
export function shownPrice(row: IndexRow, variants: number[], scene = false) {
  return row.x[leadIndex(row, variants, scene)]?.p;
}

function sortRows(matched: Sweep["matched"], state: FilterState, options: RunOptions, unit: string | undefined) {
  const list = [...matched];
  const scene = !!state.snimki;
  if (state.podredi === "asc" || state.podredi === "desc") {
    const sign = state.podredi === "asc" ? 1 : -1;
    const price = new Map(list.map(({ row, variants }) => {
      // при избран диапазон вариантите вече са в мярката; иначе цената на картата
      const priced = variants.filter((index) => { const p = row.x[index].p; return !!p && (!unit || !state.merka || p[1] === unit); });
      if (!priced.length) return [row.id, { value: shownPrice(row, variants, scene)?.[0], lead: undefined as number | undefined }] as const;
      // картата показва варианта, по чиято цена е подредена серията: най-евтиния при „цена ↑“, най-скъпия при „цена ↓“
      const lead = priced.reduce((best, index) => ((row.x[index].p![0] - row.x[best].p![0]) * sign < 0 ? index : best));
      return [row.id, { value: row.x[lead].p![0], lead }] as const;
    }));
    // продуктите без цена са последни и при двете подредби
    return list.sort((a, b) => {
      const first = price.get(a.row.id)?.value;
      const second = price.get(b.row.id)?.value;
      if (first === undefined || second === undefined) return Number(first === undefined) - Number(second === undefined) || compareRank(a.row, b.row);
      return (first - second) * sign || compareRank(a.row, b.row);
    }).map((item) => ({ ...item, lead: price.get(item.row.id)?.lead }));
  }
  if (state.podredi === "novi") {
    return list.sort((a, b) => {
      if (a.row.d === undefined || b.row.d === undefined) return Number(a.row.d === undefined) - Number(b.row.d === undefined) || compareRank(a.row, b.row);
      return b.row.d - a.row.d || compareRank(a.row, b.row);
    });
  }
  const score = options.score;
  return list.sort((a, b) => (score ? score(b.row) - score(a.row) : 0) || compareRank(a.row, b.row));
}

/** Избраните филтри като етикети за махане, в реда на групите */
export function chips(state: FilterState, defs: FacetDef[], unit: string | undefined, textChip = true): { key: string; value?: string; label: string }[] {
  const out: { key: string; value?: string; label: string }[] = [];
  for (const def of defs) for (const value of state.sets[def.key] ?? []) {
    const option = def.options.find((item) => item.v === value);
    if (option) out.push({ key: def.key, value, label: option.l });
  }
  if (state.ot !== undefined || state.do !== undefined) {
    const from = state.ot !== undefined ? String(state.ot).replace(".", ",") : "0";
    const to = state.do !== undefined ? String(state.do).replace(".", ",") : "…";
    out.push({ key: "cena", label: `Цена ${from}–${to} €${unit ? `/${unit}` : ""}` });
  }
  if (textChip && state.tarsi) out.push({ key: "tarsi", label: `„${state.tarsi}“` });
  return out;
}

/** Групите по подредба на картата, когато подредбата е „Препоръчани“ (настилки, плочки, детайли…) */
export function layoutGroups<T extends { row: IndexRow }>(items: T[], grouped: boolean): { layout: string; items: T[] }[] {
  const groups: { layout: string; items: T[] }[] = [];
  for (const item of items) {
    const group = grouped ? groups.find((entry) => entry.layout === item.row.l) : groups.at(-1);
    if (group?.layout === item.row.l) group.items.push(item);
    else groups.push({ layout: item.row.l, items: [item] });
  }
  return groups;
}

/** Кой вариант води картата и кои два са мострите под нея */
export function pick(row: IndexRow, variants: number[], scene = false, lead?: number): { lead: number; swatches: number[] } {
  const candidates = variants.length ? variants : row.x.map((_, index) => index);
  const swatches = row.x.length > 1 ? candidates.filter((index) => row.x[index].i0 ?? row.x[index].im).slice(0, 2) : [];
  return { lead: lead ?? leadIndex(row, candidates, scene), swatches };
}

/**
 * Редът само с вариантите, които картата показва (водещият и двете мостри): за първата страница, която идва с
 * готовата страница. Серия със сто цвята не носи и стоте в HTML-а; целите редове са в индекса.
 */
export function slim<T extends { row: IndexRow; variants: number[]; lead?: number }>(item: T, scene = false): T {
  const { lead, swatches } = pick(item.row, item.variants, scene, item.lead);
  const keep = [...new Set([lead, ...swatches])].sort((a, b) => a - b);
  if (keep.length === item.row.x.length) return item;
  const row: IndexRow = { ...item.row, x: keep.map((index) => item.row.x[index]), vc: item.row.vc ?? item.row.x.length };
  return { ...item, row, variants: keep.map((_, index) => index), ...(item.lead !== undefined ? { lead: keep.indexOf(lead) } : {}) };
}
