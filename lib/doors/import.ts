/**
 * Форматът за внасяне на данни от таблица (docs/DOOR-CONFIGURATOR.md § 4). Седем листа, всеки с прости колони,
 * така че М2 да попълни листата на производителя в Excel и да я зареди през панела по-късно, без промяна в кода.
 *
 * Две чисти функции: таблица → набор данни и обратно. Обратната посока дава шаблона за попълване.
 * Условията се пишат като текст: `rebate=flush; collection=sofia|trend` (точка и запетая = И, черта = ИЛИ).
 */
import { paramIds, priceLineIds, type Cond, type DoorDataset, type DoorOption, type ParamId } from "./types";

export type Row = Record<string, string>;
export type Sheets = Record<SheetName, Row[]>;

export const sheetNames = ["settings", "collections", "options", "applies", "rules", "coverage", "prices"] as const;
export type SheetName = (typeof sheetNames)[number];

/** Колоните на всеки лист, в реда на шаблона */
export const sheetColumns: Record<SheetName, readonly string[]> = {
  settings: ["key", "value"],
  collections: ["id", "label", "line", "hint", "catalog_series", "catalog_variant"],
  options: ["param", "id", "label", "hint", "code", "mfr_label", "group", "fn", "swatch", "is_none", "default", "range_min", "range_max", "opening_w", "opening_h", "sketch"],
  applies: ["param", "when"],
  rules: ["id", "param", "when", "allow", "deny", "reason"],
  coverage: ["param", "when", "options"],
  prices: ["id", "line", "kind", "param", "when", "list", "code"],
};

const text = (v: string | undefined) => (v ?? "").trim();
const idList = (v: string | undefined): string[] => text(v).split(/[\s,|]+/).filter(Boolean);
const yes = (v: string | undefined) => /^(1|x|да|yes|true)$/i.test(text(v));
const num = (v: string | undefined): number => Number(text(v).replace(/\s/g, "").replace(",", "."));

export function parseWhen(v: string | undefined): Cond[] {
  return text(v)
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [param, values = ""] = part.split("=");
      return { param: param.trim() as Cond["param"], in: values.split("|").map((x) => x.trim()).filter(Boolean) };
    });
}

export const formatWhen = (when: Cond[] | undefined): string => (when ?? []).map((c) => `${c.param}=${c.in.join("|")}`).join("; ");

/** Таблица → набор данни. Резултатът НЕ е проверен: след това минава през `validateDataset`. */
export function datasetFromSheets(sheets: Sheets): unknown {
  const settings = Object.fromEntries(sheets.settings.map((r) => [text(r.key), text(r.value)]));
  const params = Object.fromEntries(paramIds.map((p) => [p, [] as DoorOption[]])) as Record<ParamId, DoorOption[]>;
  const defaults: Partial<Record<ParamId, string>> = {};
  for (const r of sheets.options) {
    const param = text(r.param) as ParamId;
    if (!params[param]) (params as Record<string, DoorOption[]>)[param] = [];
    const o: DoorOption = { id: text(r.id), label: text(r.label) };
    if (text(r.hint)) o.hint = text(r.hint);
    if (text(r.code)) o.code = text(r.code);
    if (text(r.mfr_label)) o.mfrLabel = text(r.mfr_label);
    if (text(r.group)) o.group = text(r.group);
    if (text(r.fn)) o.fn = text(r.fn) as DoorOption["fn"];
    if (text(r.swatch)) o.swatch = text(r.swatch);
    if (yes(r.is_none)) o.isNone = true;
    if (text(r.range_min) || text(r.range_max)) o.range = { min: num(r.range_min), max: num(r.range_max) };
    if (text(r.opening_w) || text(r.opening_h)) o.opening = { w: num(r.opening_w), h: num(r.opening_h) };
    if (text(r.sketch)) {
      try {
        o.sketch = JSON.parse(text(r.sketch)) as DoorOption["sketch"];
      } catch {
        // невалиден чертеж: моделът остава без чертеж, вместо да спре цялото внасяне
      }
    }
    params[param].push(o);
    if (yes(r.default)) defaults[param] = o.id;
  }
  const priced = Object.fromEntries(priceLineIds.map((line) => [line, idList(settings[`priced_${line}`])]));
  return {
    schema: settings.schema,
    version: num(settings.version),
    id: settings.id,
    updatedAt: settings.updated_at,
    demo: yes(settings.demo),
    manufacturer: settings.manufacturer,
    collections: sheets.collections.map((r) => ({
      id: text(r.id),
      label: text(r.label),
      ...(text(r.line) ? { line: text(r.line) } : {}),
      ...(text(r.hint) ? { hint: text(r.hint) } : {}),
      ...(text(r.catalog_series) ? { catalogSeries: text(r.catalog_series) } : {}),
      ...(text(r.catalog_variant) ? { catalogVariantId: text(r.catalog_variant) } : {}),
    })),
    params,
    defaults,
    applies: sheets.applies.map((r) => ({ param: text(r.param), when: parseWhen(r.when) })),
    rules: sheets.rules.map((r) => ({
      id: text(r.id),
      when: parseWhen(r.when),
      param: text(r.param),
      ...(text(r.allow) ? { allow: idList(r.allow) } : {}),
      ...(text(r.deny) ? { deny: idList(r.deny) } : {}),
      reason: text(r.reason),
    })),
    coverage: sheets.coverage.map((r) => ({ param: text(r.param), ...(text(r.when) ? { when: parseWhen(r.when) } : {}), ...(text(r.options) ? { options: idList(r.options) } : {}) })),
    pricing: { currency: settings.currency, coefficient: num(settings.coefficient), vatRate: num(settings.vat_rate), provisional: yes(settings.provisional), priced },
    prices: sheets.prices.map((r) => ({ id: text(r.id), line: text(r.line), kind: text(r.kind), ...(text(r.param) ? { param: text(r.param) } : {}), when: parseWhen(r.when), list: num(r.list), ...(text(r.code) ? { code: text(r.code) } : {}) })),
  };
}

/** Набор данни → таблица: шаблонът за попълване и проверка, че внасянето не губи нищо */
export function sheetsFromDataset(ds: DoorDataset): Sheets {
  const flag = (v: boolean | undefined) => (v ? "x" : "");
  return {
    settings: [
      ["schema", ds.schema],
      ["version", String(ds.version)],
      ["id", ds.id],
      ["updated_at", ds.updatedAt],
      ["demo", flag(ds.demo)],
      ["manufacturer", ds.manufacturer],
      ["currency", ds.pricing.currency],
      ["coefficient", String(ds.pricing.coefficient)],
      ["vat_rate", String(ds.pricing.vatRate)],
      ["provisional", flag(ds.pricing.provisional)],
      ...priceLineIds.map((line) => [`priced_${line}`, (ds.pricing.priced[line] ?? []).join(" ")]),
    ].map(([key, value]) => ({ key, value })),
    collections: ds.collections.map((c) => ({ id: c.id, label: c.label, line: c.line ?? "", hint: c.hint ?? "", catalog_series: c.catalogSeries ?? "", catalog_variant: c.catalogVariantId ?? "" })),
    options: paramIds.flatMap((param) =>
      ds.params[param].map((o) => ({
        param,
        id: o.id,
        label: o.label,
        hint: o.hint ?? "",
        code: o.code ?? "",
        mfr_label: o.mfrLabel ?? "",
        group: o.group ?? "",
        fn: o.fn ?? "",
        swatch: o.swatch ?? "",
        is_none: flag(o.isNone),
        default: flag(ds.defaults[param] === o.id),
        range_min: o.range ? String(o.range.min) : "",
        range_max: o.range ? String(o.range.max) : "",
        opening_w: o.opening ? String(o.opening.w) : "",
        opening_h: o.opening ? String(o.opening.h) : "",
        sketch: o.sketch ? JSON.stringify(o.sketch) : "",
      })),
    ),
    applies: ds.applies.map((a) => ({ param: a.param, when: formatWhen(a.when) })),
    rules: ds.rules.map((r) => ({ id: r.id, param: r.param, when: formatWhen(r.when), allow: (r.allow ?? []).join(" "), deny: (r.deny ?? []).join(" "), reason: r.reason })),
    coverage: ds.coverage.map((c) => ({ param: c.param, when: formatWhen(c.when), options: (c.options ?? []).join(" ") })),
    prices: ds.prices.map((p) => ({ id: p.id, line: p.line, kind: p.kind, param: p.param ?? "", when: formatWhen(p.when), list: String(p.list), code: p.code ?? "" })),
  };
}

/* ───────── CSV (един файл на лист; разделител „;“, както го записва Excel на български) ───────── */

const quote = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCsv(sheet: SheetName, rows: Row[]): string {
  const cols = sheetColumns[sheet];
  return [cols.join(";"), ...rows.map((r) => cols.map((c) => quote(r[c] ?? "")).join(";"))].join("\r\n") + "\r\n";
}

export function fromCsv(csv: string): Row[] {
  const rows: string[][] = [];
  let cell = "";
  let row: string[] = [];
  let quoted = false;
  const src = csv.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ";") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ""])));
}
