/**
 * Проверка на набор данни за конфигуратора преди да стигне до клиента (docs/DOOR-CONFIGURATOR.md § 3).
 * Данните идват от файл, а по-късно от панела: грешка в тях не бива да стигне до клиента като странна цена или
 * липсваща опция. Затова всяка препратка се проверява и наборът с грешки се отказва целият.
 */
import { DATASET_SCHEMA, DATASET_VERSION, lockFunctions, paramIds, priceLineIds, type Cond, type DoorDataset, type ParamId } from "./types";

export type DatasetCheck = { ok: true; dataset: DoorDataset } | { ok: false; errors: string[] };

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const SWATCH = /^#[0-9a-f]{6}$/i;
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isParam = (v: unknown): v is ParamId => paramIds.some((p) => p === v);
/** Параметри с общ списък: без свои опции ползват тези на посочения параметър (lib/doors/engine.ts, `optionsOf`) */
const SHARED_OPTIONS: Partial<Record<ParamId, ParamId>> = { colour2: "colour", passiveModel: "model", passiveWidth: "width" };
const OPTIONAL_PARAMS: readonly ParamId[] = ["passiveModel", "passiveWidth"];

/** Параметри с id, които кодът познава (чертежите и стъпките са за тях): други стойности са грешка в данните */
const FIXED: Partial<Record<ParamId, readonly string[]>> = {
  leafCount: ["single", "double"],
  colourMode: ["one", "two"],
  side: ["left", "right"],
  lockFunction: lockFunctions,
};

export function validateDataset(raw: unknown): DatasetCheck {
  const errors: string[] = [];
  const err = (message: string) => void errors.push(message);
  if (!isRecord(raw)) return { ok: false, errors: ["данните не са обект"] };
  if (raw.schema !== DATASET_SCHEMA) err(`schema трябва да е „${DATASET_SCHEMA}“`);
  if (raw.version !== DATASET_VERSION) err(`version трябва да е ${DATASET_VERSION}`);
  if (typeof raw.id !== "string" || !ID.test(raw.id)) err("id липсва или има непозволени знаци");
  if (typeof raw.demo !== "boolean") err("demo трябва да е true или false");
  if (typeof raw.manufacturer !== "string" || !raw.manufacturer) err("manufacturer липсва");

  const collections = Array.isArray(raw.collections) ? raw.collections.filter(isRecord) : [];
  if (!collections.length) err("няма колекции");
  const collectionIds = new Set<string>();
  for (const c of collections) {
    if (typeof c.id !== "string" || !ID.test(c.id)) err(`колекция с невалидно id: ${String(c.id)}`);
    else if (collectionIds.has(c.id)) err(`повторена колекция: ${c.id}`);
    else collectionIds.add(c.id);
    if (typeof c.label !== "string" || !c.label) err(`колекция без име: ${String(c.id)}`);
  }

  const params = isRecord(raw.params) ? raw.params : {};
  const optionIds = new Map<ParamId, Set<string>>();
  for (const param of paramIds) {
    const list = params[param];
    const ids = new Set<string>();
    optionIds.set(param, ids);
    if (!Array.isArray(list)) {
      // параметрите, добавени след версия 1 (второто крило), може да липсват: тогава ползват списъка на първото
      if (!OPTIONAL_PARAMS.includes(param)) err(`params.${param} липсва (може да е празен списък)`);
      continue;
    }
    for (const o of list) {
      if (!isRecord(o) || typeof o.id !== "string" || !ID.test(o.id)) {
        err(`params.${param}: опция с невалидно id`);
        continue;
      }
      if (ids.has(o.id)) err(`params.${param}: повторена опция ${o.id}`);
      ids.add(o.id);
      if (typeof o.label !== "string" || !o.label) err(`params.${param}.${o.id}: липсва име`);
      if (o.swatch !== undefined && (typeof o.swatch !== "string" || !SWATCH.test(o.swatch))) err(`params.${param}.${o.id}: swatch не е #rrggbb`);
      if (param === "model" && (typeof o.group !== "string" || !collectionIds.has(o.group))) err(`params.model.${o.id}: group не е колекция`);
      if (param === "lock" && !lockFunctions.some((f) => f === o.fn)) err(`params.lock.${o.id}: fn липсва или не е сред ${lockFunctions.join(", ")}`);
      if (param === "wallRange") {
        const r = isRecord(o.range) ? o.range : null;
        if (!r || typeof r.min !== "number" || typeof r.max !== "number" || r.min > r.max) err(`params.wallRange.${o.id}: range липсва или е обърнат`);
      }
      const fixed = FIXED[param];
      if (fixed && !fixed.includes(o.id)) err(`params.${param}.${o.id}: позволени са само ${fixed.join(", ")}`);
    }
  }
  if (optionIds.get("construction")!.size && !optionIds.get("construction")!.has("swing")) err("params.construction трябва да има опция „swing“");
  // вторият цвят може да ползва списъка на първия
  if (!optionIds.get("colour2")!.size) optionIds.set("colour2", optionIds.get("colour")!);

  const idsOf = (param: ParamId): Set<string> | undefined => {
    const own = optionIds.get(param);
    const shared = SHARED_OPTIONS[param];
    return own?.size || !shared ? own : optionIds.get(shared);
  };
  const knows = (param: unknown, id: string): boolean => (param === "collection" ? collectionIds.has(id) : isParam(param) && !!idsOf(param)?.has(id));
  const checkWhen = (where: string, when: unknown): Cond[] => {
    if (when === undefined) return [];
    if (!Array.isArray(when)) {
      err(`${where}: when не е списък`);
      return [];
    }
    for (const c of when) {
      if (!isRecord(c) || (c.param !== "collection" && !isParam(c.param)) || !Array.isArray(c.in) || !c.in.length) {
        err(`${where}: невалидно условие`);
        continue;
      }
      for (const id of c.in) if (typeof id !== "string" || !knows(c.param, id)) err(`${where}: непозната опция ${String(c.param)}=${String(id)}`);
    }
    return when as Cond[];
  };
  const checkIds = (where: string, param: unknown, ids: unknown) => {
    if (ids === undefined) return;
    if (!Array.isArray(ids)) return err(`${where}: списъкът с опции не е списък`);
    for (const id of ids) if (typeof id !== "string" || !knows(param, id)) err(`${where}: непозната опция ${String(param)}=${String(id)}`);
  };

  const defaults = isRecord(raw.defaults) ? raw.defaults : {};
  for (const [param, id] of Object.entries(defaults)) if (!isParam(param) || typeof id !== "string" || !knows(param, id)) err(`defaults.${param}: непозната опция`);

  const list = (key: string): Record<string, unknown>[] => {
    const v = raw[key];
    if (!Array.isArray(v)) {
      err(`${key} липсва (може да е празен списък)`);
      return [];
    }
    return v.filter(isRecord);
  };
  for (const a of list("applies")) {
    if (!isParam(a.param)) err("applies: непознат параметър");
    checkWhen(`applies.${String(a.param)}`, a.when);
  }
  const ruleIds = new Set<string>();
  for (const r of list("rules")) {
    const where = `rules.${String(r.id)}`;
    if (typeof r.id !== "string" || !r.id) err("правило без id");
    else if (ruleIds.has(r.id)) err(`повторено правило ${r.id}`);
    else ruleIds.add(r.id);
    if (!isParam(r.param)) err(`${where}: непознат параметър`);
    if (typeof r.reason !== "string" || !r.reason.trim()) err(`${where}: липсва причина на човешки език`);
    if (r.allow === undefined && r.deny === undefined) err(`${where}: няма нито allow, нито deny`);
    checkWhen(where, r.when);
    checkIds(where, r.param, r.allow);
    checkIds(where, r.param, r.deny);
  }
  for (const c of list("coverage")) {
    if (!isParam(c.param)) err("coverage: непознат параметър");
    checkWhen(`coverage.${String(c.param)}`, c.when);
    checkIds(`coverage.${String(c.param)}`, c.param, c.options);
  }

  const pricing = isRecord(raw.pricing) ? raw.pricing : null;
  if (!pricing) err("pricing липсва");
  else {
    if (pricing.currency !== "EUR") err("pricing.currency трябва да е EUR");
    if (typeof pricing.coefficient !== "number" || !(pricing.coefficient > 0)) err("pricing.coefficient трябва да е положително число");
    if (typeof pricing.vatRate !== "number" || pricing.vatRate < 0 || pricing.vatRate >= 1) err("pricing.vatRate трябва да е между 0 и 1");
    if (typeof pricing.provisional !== "boolean") err("pricing.provisional трябва да е true или false");
    const priced = isRecord(pricing.priced) ? pricing.priced : {};
    for (const line of priceLineIds) {
      const ps = priced[line];
      // ред без запис (напр. второто крило в набор без двукрили врати) значи „нищо не доплаща“
      if (ps === undefined) continue;
      if (!Array.isArray(ps) || ps.some((p) => !isParam(p))) err(`pricing.priced.${line}: липсва или има непознат параметър`);
    }
  }
  const priceIds = new Set<string>();
  for (const p of list("prices")) {
    const where = `prices.${String(p.id)}`;
    if (typeof p.id !== "string" || !p.id) err("цена без id");
    else if (priceIds.has(p.id)) err(`повторена цена ${p.id}`);
    else priceIds.add(p.id);
    if (!priceLineIds.some((l) => l === p.line)) err(`${where}: непознат ред ${String(p.line)}`);
    if (p.kind !== "base" && p.kind !== "surcharge") err(`${where}: kind трябва да е base или surcharge`);
    // доплащането може да е и отстъпка (напр. мотив само от едната страна е по-евтин); основната цена не може
    if (typeof p.list !== "number" || !Number.isFinite(p.list) || (p.kind !== "surcharge" && p.list < 0)) err(`${where}: list трябва да е число от 0 нагоре`);
    const when = checkWhen(where, p.when);
    if (p.kind === "surcharge") {
      if (!isParam(p.param)) err(`${where}: доплащане без параметър`);
      else if (!when.some((c) => c.param === p.param)) err(`${where}: условията не посочват опция на ${p.param}`);
    }
  }

  if (errors.length) return { ok: false, errors };
  // набор от преди второто крило: липсващите му списъци стават празни (ползват тези на първото крило)
  const dataset = raw as unknown as DoorDataset;
  return { ok: true, dataset: { ...dataset, params: { ...Object.fromEntries(OPTIONAL_PARAMS.map((p) => [p, []])), ...dataset.params } } };
}
