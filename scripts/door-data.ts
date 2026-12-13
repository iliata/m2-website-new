/**
 * Данните на конфигуратора на врати (docs/DOOR-CONFIGURATOR.md).
 *
 *   npx tsx scripts/door-data.ts template [папка]        шаблон за попълване: 7 CSV файла от демо набора
 *   npx tsx scripts/door-data.ts check <файл.json|папка> проверява набор (JSON или папка с CSV); --out записва JSON
 *   npx tsx scripts/door-data.ts sample <поръчка.xml>    примерен набор от истинска поръчка + каталога
 *   npx tsx scripts/door-data.ts gaps <файл.json>        какво липсва по колекции (за искането към производителя)
 *
 * Примерният набор носи листови цени на доставчика. Записва се САМО в `.door-data/` (извън git) и скриптът не
 * печата нито една цена, код или име на партньор: само броя на прочетените редове.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { validateDataset } from "../lib/doors/dataset";
import { datasetFromSheets, fromCsv, sheetNames, sheetsFromDataset, toCsv, type Sheets } from "../lib/doors/import";
import type { Cond, DoorDataset, DoorOption, ParamId, PriceRow } from "../lib/doors/types";

const ROOT = process.cwd();
const PRIVATE_DIR = path.join(ROOT, ".door-data");
const readJson = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const demo = () => readJson<DoorDataset & { $comment?: string }>(path.join(ROOT, "data/door-configurator/demo.json"));

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function load(target: string): unknown {
  if (statSync(target).isDirectory()) {
    const sheets = Object.fromEntries(sheetNames.map((name) => [name, fromCsv(readFileSync(path.join(target, `${name}.csv`), "utf8"))])) as Sheets;
    return datasetFromSheets(sheets);
  }
  return readJson<unknown>(target);
}

function checkedOrExit(raw: unknown): DoorDataset {
  const result = validateDataset(raw);
  if (!result.ok) fail(`Грешки в данните (${result.errors.length}):\n- ${result.errors.join("\n- ")}`);
  return result.dataset;
}

/* ───────── template ───────── */

function template(dir = path.join(PRIVATE_DIR, "template")) {
  mkdirSync(dir, { recursive: true });
  const sheets = sheetsFromDataset(checkedOrExit(demo()));
  // BOM, за да отвори Excel кирилицата правилно
  for (const name of sheetNames) writeFileSync(path.join(dir, `${name}.csv`), `\uFEFF${toCsv(name, sheets[name])}`);
  console.log(`Шаблонът е в ${path.relative(ROOT, dir)}: ${sheetNames.map((n) => `${n}.csv`).join(", ")}`);
}

/* ───────── check ───────── */

function check(target: string | undefined, out: string | undefined) {
  if (!target) fail("Посочете файл .json или папка с CSV.");
  const ds = checkedOrExit(load(target));
  console.log(`Наборът „${ds.id}“ е наред: ${ds.collections.length} колекции, ${ds.params.model.length} модела, ${ds.rules.length} правила, ${ds.prices.length} ценови реда${ds.demo ? " (демо)" : ""}.`);
  if (out) {
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(ds, null, 1)}\n`);
    console.log(`Записан: ${out}`);
  }
}

/* ───────── gaps ───────── */

function gaps(target: string | undefined) {
  if (!target) fail("Посочете файл .json.");
  const ds = checkedOrExit(load(target));
  const pins = (row: PriceRow, param: string) => row.when.find((c) => c.param === param)?.in ?? [];
  console.log("Колекция | модели | модели с основна цена | модели с чертеж");
  for (const c of ds.collections) {
    const models = ds.params.model.filter((m) => m.group === c.id);
    const priced = models.filter((m) => ds.prices.some((r) => r.line === "leaf" && r.kind === "base" && (pins(r, "model").includes(m.id) || pins(r, "collection").includes(c.id))));
    console.log(`${c.line ?? ""} ${c.label} | ${models.length} | ${priced.length} | ${models.filter((m) => m.sketch).length}`);
  }
  const covered = new Set(ds.coverage.map((c) => c.param));
  console.log(`\nПараметри без правила от производителя: ${Object.keys(ds.params).filter((p) => ds.params[p as ParamId].length && !covered.has(p as ParamId)).join(", ") || "няма"}`);
  for (const line of ["frame", "sliding", "handle"] as const) console.log(`Основни цени за „${line}“: ${ds.prices.filter((r) => r.line === line && r.kind === "base").length}`);
}

/* ───────── sample: каталогът + една истинска поръчка ───────── */

interface CatalogSeries {
  slug: string;
  brand: string | null;
  collection: string | null;
  description: string;
  variants: { id: string }[];
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Колекциите и моделите от публичните описания в каталога („МОДЕЛИ В КОЛЕКЦИЯТА“) */
function fromCatalog(): { collections: DoorDataset["collections"]; models: DoorOption[] } {
  const { series } = readJson<{ series: CatalogSeries[] }>(path.join(ROOT, "data/catalog.json"));
  const collections: DoorDataset["collections"] = [];
  const models: DoorOption[] = [];
  for (const s of series) {
    const line = s.brand === "Baranski Optimo" ? "Optimo" : s.brand === "Baranski Premium" ? "Premium" : null;
    if (!line || !s.collection) continue;
    const at = s.description.indexOf("МОДЕЛИ В КОЛЕКЦИЯТА");
    if (at < 0) continue;
    const id = slug(`${line === "Premium" ? "premium-" : ""}${s.collection}`);
    collections.push({ id, label: s.collection, line, catalogSeries: s.slug, catalogVariantId: s.variants[0]?.id });
    for (const m of s.description.slice(at).matchAll(/<li><strong>([^<:]+):?<\/strong>:?\s*([^<]*)<\/li>/g)) {
      const label = m[1].trim();
      const hint = m[2].trim();
      const modelId = slug(`${line === "Premium" ? "premium-" : ""}${label.replace(/\./g, "")}`);
      if (models.some((x) => x.id === modelId)) continue;
      models.push({ id: modelId, label, group: id, ...(hint ? { hint } : {}) });
    }
  }
  return { collections, models };
}

const tag = (xml: string, name: string) => new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1].trim() ?? "";
const unxml = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");

/** Кодовете от поръчката → id на опциите в набора. Непознат код остава без съответствие и редът се пропуска. */
const REBATE: Record<string, string> = { P: "rebated", B: "flush" };
const GLASS: Record<string, string> = { B: "clear", M: "milk", G: "graphite", C: "black" };
const HANDLE_FN: Record<string, string> = { OSZCZEDNOSCIOWY: "none", KLUCZ: "key", WKLADKA: "cylinder" };

function sample(xmlFile: string | undefined) {
  if (!xmlFile) fail("Посочете XML файла на поръчката.");
  const base = demo();
  const { collections, models } = fromCatalog();
  const ds: DoorDataset = {
    ...base,
    id: "sample-order",
    updatedAt: new Date().toISOString().slice(0, 10),
    demo: false,
    collections,
    params: { ...base.params, model: models, lock: [], handleModel: base.params.handleModel.filter((o) => o.isNone), handleColour: [], wallRange: [], architrave: [], edge: [], application: [] },
    // стойностите по подразбиране за параметрите, чиито опции идват от поръчката, не се знаят
    defaults: Object.fromEntries(Object.entries(base.defaults).filter(([param]) => param !== "edge" && param !== "architrave")),
    applies: [],
    rules: base.rules.filter((r) => r.param === "hinges" || r.param === "slidingSystem"),
    // от една поръчка съвместимостта не се вижда: потвърдено е само каквото е структурно
    coverage: [{ param: "model" }, { param: "side" }, { param: "width" }, { param: "rebate" }, { param: "hinges" }, { param: "handleModel", options: ["later"] }],
    pricing: { ...base.pricing, coefficient: 1, provisional: true },
    prices: [],
  };
  delete (ds as { $comment?: string }).$comment;
  const add = (param: ParamId, option: DoorOption): string => {
    const list = ds.params[param];
    const found = list.find((o) => o.id === option.id);
    if (!found) list.push(option);
    return option.id;
  };
  const when = (pairs: [Cond["param"], string | undefined][]): Cond[] => pairs.filter((p): p is [Cond["param"], string] => !!p[1]).map(([param, v]) => ({ param, in: [v] }));
  const xml = readFileSync(xmlFile, "utf8");
  let read = 0;
  let skipped = 0;
  for (const item of xml.matchAll(/<Line-Item>([\s\S]*?)<\/Line-Item>/g)) {
    const x = item[1];
    const get = (name: string) => unxml(tag(x, name));
    const list = Number(get("OrderedUnitListPrice").replace(",", "."));
    const code = get("SupplierItemCode");
    const text = get("ItemDescription");
    const category = get("Parameter_ProductCategory");
    if (!code || !Number.isFinite(list) || list <= 0) {
      skipped++;
      continue;
    }
    const id = `x${String(read + 1).padStart(3, "0")}`;
    if (category === "Skrzydło") {
      const name = /^Skrz\.\s+([A-Z]+ [A-Z0-9.]+)/.exec(text)?.[1] ?? "";
      const model = models.find((m) => m.label.toUpperCase() === name);
      const rebate = REBATE[get("Parameter_DoorType")];
      if (!model || (!rebate && get("Parameter_DoorType") !== "S")) {
        skipped++;
        continue;
      }
      const colour = get("Parameter_Color");
      const colour2 = get("Parameter_Color2");
      const lockCode = get("Parameter_DoorLock");
      const lockName = get("Parameter_DoorLock_Name");
      const fn = /KLUCZ/.test(lockName) ? "key" : /WKŁADKA/.test(lockName) ? "cylinder" : /OSZCZ/.test(lockName) ? "none" : undefined;
      const lock = fn ? add("lock", { id: slug(`${lockCode}-${fn}`), label: lockName, mfrLabel: lockName, code: lockCode, fn }) : undefined;
      const edge = get("Parameter_Rim") ? add("edge", { id: slug(get("Parameter_Rim")), label: get("Parameter_Rim"), mfrLabel: get("Parameter_Rim") }) : undefined;
      const application = get("Parameter_Pattern1") ? add("application", { id: slug(get("Parameter_Pattern1")), label: get("Parameter_Pattern1"), mfrLabel: get("Parameter_Pattern1") }) : undefined;
      if (colour && !ds.params.colour.some((c) => c.id === colour)) add("colour", { id: colour, label: colour });
      if (colour2 && !ds.params.colour.some((c) => c.id === colour2)) add("colour", { id: colour2, label: colour2 });
      ds.prices.push({
        id,
        line: "leaf",
        kind: "base",
        code,
        list,
        // точното изпълнение от поръчката: всички параметри с влияние върху цената са заковани
        when: when([
          ["model", model.id],
          ["leafCount", "single"],
          ["construction", rebate ? "swing" : "slide-wall"],
          ["width", String(Number(get("Parameter_DoorWidth")) * 10)],
          ["height", "standard"],
          ["rebate", rebate],
          ["colourMode", get("Parameter_ColorMode") === "2" ? "two" : "one"],
          ["colour", colour],
          ["colour2", colour2 || undefined],
          ["glass", GLASS[get("Parameter_Glass")]],
          ["lock", lock],
          ["hinges", rebate ? (get("Parameter_Hinge").startsWith("3") ? "hidden3d" : "std3") : undefined],
          ["edge", edge],
          ["application", application],
        ]),
      });

    } else if (category === "Ościeżnica regulowana") {
      const rebate = REBATE[get("Parameter_DoorType")];
      const range = /D\.(\d+)-(\d+)/.exec(text);
      const wall = range ? add("wallRange", { id: slug(`${get("Parameter_Thickness")}-${range[1]}-${range[2]}`), label: `${range[1]}–${range[2]} мм`, code: get("Parameter_Thickness"), range: { min: Number(range[1]), max: Number(range[2]) } }) : undefined;
      const band = get("Parameter_Band");
      const architrave = band ? add("architrave", { id: `band-${slug(band)}`, label: `Первази, код ${band}`, code: band }) : undefined;
      ds.prices.push({
        id,
        line: "frame",
        kind: "base",
        code,
        list,
        when: when([
          ["frameType", "adjustable"],
          ["rebate", rebate],
          ["width", String(Number(get("Parameter_DoorWidth")) * 10)],
          ["colour", get("Parameter_Color")],
          ["wallRange", wall],
          ["architrave", architrave],
          ["frameColour", "same"],
        ]),
      });
    } else if (category === "Szyld dolny" || category === "Klamka długa") {
      const name = /^Klamka\s+([A-Z]+)/.exec(text)?.[1] ?? "";
      const fn = HANDLE_FN[get("Parameter_DoorLock_NameShort")];
      if (!name || !fn) {
        skipped++;
        continue;
      }
      const model = add("handleModel", { id: slug(name), label: name.charAt(0) + name.slice(1).toLowerCase(), mfrLabel: category });
      const colourText = text.replace(/^Klamka\s+\S+\s+(?:WKŁ\.|KL\.)?\s*/, "");
      const colour = add("handleColour", { id: slug(get("Parameter_Color")), label: colourText, mfrLabel: colourText, code: get("Parameter_Color") });
      ds.prices.push({ id, line: "handle", kind: "base", code, list, when: when([["handleModel", model], ["handleColour", colour], ["lockFunction", fn]]) });
    } else {
      skipped++;
      continue;
    }
    read++;
  }
  // „ще избера по-късно“ остава последна
  ds.params.handleModel.sort((a, b) => Number(!!a.isNone) - Number(!!b.isNone));
  const out = path.join(PRIVATE_DIR, "sample.json");
  mkdirSync(PRIVATE_DIR, { recursive: true });
  writeFileSync(out, `${JSON.stringify(checkedOrExit(ds), null, 1)}\n`);
  console.log(`Примерният набор е записан в ${path.relative(ROOT, out)} (извън git): ${ds.collections.length} колекции, ${ds.params.model.length} модела, ${read} ценови реда от поръчката, ${skipped} пропуснати.`);
}

const [command, ...rest] = process.argv.slice(2);
const outAt = rest.indexOf("--out");
const out = outAt >= 0 ? rest[outAt + 1] : undefined;
const args = outAt >= 0 ? rest.filter((_, i) => i !== outAt && i !== outAt + 1) : rest;
if (command === "template") template(args[0]);
else if (command === "check") check(args[0], out);
else if (command === "sample") sample(args[0]);
else if (command === "gaps") gaps(args[0]);
else fail("Команди: template [папка] | check <файл|папка> [--out файл.json] | sample <поръчка.xml> | gaps <файл.json>");

