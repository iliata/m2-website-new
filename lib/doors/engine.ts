/**
 * Ядрото на конфигуратора на врати: състояние, съвместимост и какво още липсва. Чисти функции без React,
 * без мрежа и без часовник, за да се тестват и да се изпълняват еднакво в браузъра и на сървъра.
 *
 * Три правила, които важат навсякъде тук:
 * 1. Невъзможната опция се показва изключена с причина на човешки език. Не се крие.
 * 2. Изборът, направен от клиента (`touched`), НИКОГА не се сменя автоматично. Ако друг избор го направи
 *    невъзможен, той остава и се показва като противоречие, което клиентът решава сам.
 * 3. Където производителят не е дал правила (`coverage`), опцията се предлага с бележка „уточнява се при
 *    запитване“. Нищо не се отгатва.
 */
import { doorReasons } from "@/content/door-configurator";
import { MAX_QTY, WALL_MM, multiParams, paramIds, type Cond, type CondParam, type DoorDataset, type DoorOption, type DoorState, type ParamId } from "./types";

export const emptyState = (): DoorState => ({ values: {}, extras: [], wallMm: null, qty: 1, touched: [] });

/** Опциите на параметъра. Вторият цвят ползва списъка на първия, ако данните не дават отделен. */
export const optionsOf = (ds: DoorDataset, param: ParamId): DoorOption[] => {
  const own = ds.params[param] ?? [];
  if (own.length) return own;
  // второто крило избира от същите модели и ширини, ако данните не дават отделен списък
  const from: Partial<Record<ParamId, ParamId>> = { colour2: "colour", passiveModel: "model", passiveWidth: "width" };
  const source = from[param];
  return source ? (ds.params[source] ?? []) : own;
};
export const optionOf = (ds: DoorDataset, param: ParamId, id: string | undefined): DoorOption | undefined => (id ? optionsOf(ds, param).find((o) => o.id === id) : undefined);

/** Плъзгаща ли е вратата: всяка конструкция освен „swing“ (договорът за данните, § 3) */
export const isSliding = (state: DoorState): boolean => !!state.values.construction && state.values.construction !== "swing";

/** Параметрите, които важат само за отваряема врата с каса */
const SWING_ONLY: readonly ParamId[] = ["rebate", "frameType", "wallRange", "frameColour", "architrave", "hinges"];

/**
 * Параметрите, които клиентът избира сам в основните стъпки. Останалите се попълват по подразбиране и се
 * сменят от „Още настройки“.
 */
export const BASIC_PARAMS: readonly ParamId[] = ["model", "colour", "colour2", "width", "passiveModel", "passiveWidth", "side", "rebate", "lockFunction", "handleModel", "handleColour", "slidingSystem"];

/** Параметрите на второто крило: важат само за двукрила врата */
const DOUBLE_ONLY: readonly ParamId[] = ["passiveModel", "passiveWidth"];
export const isDouble = (state: DoorState): boolean => state.values.leafCount === "double";

type Seen = Set<CondParam>;

/**
 * Обхватът на касата за измерената стена; undefined → няма такъв обхват в данните. Със `state` се спазват и
 * правилата за `wallRange`: различните каси (по колекция и фалц) имат свои редици от обхвати за една и съща стена.
 */
export function wallRangeOf(ds: DoorDataset, wallMm: number | null, state?: DoorState): DoorOption | undefined {
  if (wallMm === null) return undefined;
  const fits = optionsOf(ds, "wallRange").filter((o) => o.range && wallMm >= o.range.min && wallMm <= o.range.max);
  if (!state) return fits[0];
  // правило за обхвата не може да зависи от самия обхват
  const rules = ds.rules.filter((r) => r.param === "wallRange" && !r.when.some((c) => c.param === "wallRange") && holds(ds, state, r.when));
  return fits.find((o) => rules.every((r) => (!r.allow || r.allow.includes(o.id)) && !r.deny?.includes(o.id)));
}

/** Има ли смисъл параметърът при този избор */
export function applies(ds: DoorDataset, state: DoorState, param: ParamId, seen: Seen = new Set()): boolean {
  if (seen.has(param)) return false;
  const next = new Set(seen).add(param);
  const sliding = isSliding(state);
  if (SWING_ONLY.includes(param) && sliding) return false;
  if (param === "slidingSystem" && !sliding) return false;
  if (DOUBLE_ONLY.includes(param) && !isDouble(state)) return false;
  if (param === "colour2" && state.values.colourMode !== "two") return false;
  if (param === "handleColour") {
    const handle = optionOf(ds, "handleModel", state.values.handleModel);
    if (!handle || handle.isNone) return false;
  }
  if (param === "lock" && !state.values.lockFunction) return false;
  const entries = ds.applies.filter((a) => a.param === param);
  return entries.length === 0 || entries.some((a) => holds(ds, state, a.when, next));
}

/** Стойностите на параметъра за сравнение в условие; празно → няма избор или параметърът не важи */
export function valuesOf(ds: DoorDataset, state: DoorState, param: CondParam, seen: Seen = new Set()): string[] {
  if (param === "collection") {
    const group = optionOf(ds, "model", state.values.model)?.group;
    return group ? [group] : [];
  }
  if (!applies(ds, state, param, seen)) return [];
  if (param === "extras") return state.extras;
  if (param === "wallRange") {
    const range = wallRangeOf(ds, state.wallMm, state);
    return range ? [range.id] : [];
  }
  const v = state.values[param];
  return v ? [v] : [];
}

export const holds = (ds: DoorDataset, state: DoorState, when: Cond[] | undefined, seen: Seen = new Set()): boolean =>
  (when ?? []).every((c) => valuesOf(ds, state, c.param, seen).some((v) => c.in.includes(v)));

export type OptionStatus = "ok" | "unconfirmed" | "disabled";
export interface OptionState {
  option: DoorOption;
  status: OptionStatus;
  /** при `disabled`: защо, на човешки език */
  reason?: string;
  /**
   * при `disabled`: опцията изобщо не съществува за избраната колекция (правило само по колекция). Такава опция
   * не се показва в списъка; изключените заради друг избор на клиента се показват с причината.
   */
  fixed?: true;
}

/** Потвърдена ли е опцията с правила от производителя при този избор */
export const coversOption = (ds: DoorDataset, state: DoorState, param: ParamId, optionId: string): boolean =>
  ds.coverage.some((c) => c.param === param && (!c.options || c.options.includes(optionId)) && holds(ds, state, c.when));

/** Потвърден ли е ИЗБРАНИЯТ вариант на параметъра (при липса на избор: има ли изобщо правила за параметъра) */
export function isCovered(ds: DoorDataset, state: DoorState, param: ParamId): boolean {
  const chosen = multiParams.includes(param) ? state.extras : state.values[param] ? [state.values[param]!] : [];
  if (chosen.length) return chosen.every((id) => coversOption(ds, state, param, id));
  return ds.coverage.some((c) => c.param === param && holds(ds, state, c.when));
}

function disabledReason(ds: DoorDataset, state: DoorState, param: ParamId, option: DoorOption): string | undefined {
  if (param === "lock" && option.fn && state.values.lockFunction && option.fn !== state.values.lockFunction) return doorReasons.lockFunction;
  if (param === "colour2" && option.id === state.values.colour) return doorReasons.sameColour;
  if (param === "passiveModel") {
    // двете крила са от една колекция: производителят избира колекцията веднъж за цялата врата
    const group = optionOf(ds, "model", state.values.model)?.group;
    if (group && option.group !== group) return doorReasons.passiveCollection;
  }
  if (param === "model") {
    // моделът носи колекцията си; модел без колекция в данните не може да се поръча
    if (option.group && !ds.collections.some((c) => c.id === option.group)) return doorReasons.gone;
  }
  for (const rule of ds.rules) {
    if (rule.param !== param || !holds(ds, state, rule.when)) continue;
    if (rule.allow && !rule.allow.includes(option.id)) return rule.reason;
    if (rule.deny?.includes(option.id)) return rule.reason;
  }
  return undefined;
}

const offForCollection = (ds: DoorDataset, state: DoorState, param: ParamId, optionId: string): boolean =>
  ds.rules.some((r) => r.param === param && r.when.length > 0 && r.when.every((c) => c.param === "collection") && holds(ds, state, r.when) && ((r.allow && !r.allow.includes(optionId)) || !!r.deny?.includes(optionId)));

/** Всички опции на параметъра с това дали могат да се изберат сега */
export function availability(ds: DoorDataset, state: DoorState, param: ParamId): OptionState[] {
  return optionsOf(ds, param).map((option) => {
    const reason = disabledReason(ds, state, param, option);
    if (reason) return { option, status: "disabled", reason, ...(offForCollection(ds, state, param, option.id) ? { fixed: true as const } : {}) };
    return { option, status: coversOption(ds, state, param, option.id) ? "ok" : "unconfirmed" };
  });
}

const enabled = (ds: DoorDataset, state: DoorState, param: ParamId): DoorOption[] =>
  availability(ds, state, param)
    .filter((o) => o.status !== "disabled")
    .map((o) => o.option);

/**
 * Попълва параметрите, които клиентът НЕ е избирал сам: стойност по подразбиране от данните, иначе първата
 * възможна. Основните параметри се попълват само когато възможната опция е точно една. Избраното от клиента
 * не се пипа.
 */
export function settle(ds: DoorDataset, state: DoorState): DoorState {
  let current = state;
  // два-три кръга стигат: попълнена стойност може да отключи или да изключи следваща
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const param of paramIds) {
      if (multiParams.includes(param) || param === "wallRange") continue;
      if (current.touched.includes(param) || !applies(ds, current, param)) continue;
      const open = enabled(ds, current, param);
      const now = current.values[param];
      if (now && open.some((o) => o.id === now)) continue;
      const fallback = ds.defaults[param];
      const pick = (fallback && open.find((o) => o.id === fallback)) || (BASIC_PARAMS.includes(param) ? (open.length === 1 ? open[0] : undefined) : open[0]);
      if (pick?.id === now) continue;
      const values = { ...current.values };
      if (pick) values[param] = pick.id;
      else delete values[param];
      current = { ...current, values };
      changed = true;
    }
    if (!changed) break;
  }
  return current;
}

/** Началното състояние; `preset` идва от продуктовата страница или от споделена връзка */
export function initialState(ds: DoorDataset, preset?: Partial<DoorState>): DoorState {
  return settle(ds, { ...emptyState(), ...preset, values: { ...preset?.values }, extras: [...(preset?.extras ?? [])], touched: [...(preset?.touched ?? [])] });
}

const touch = (state: DoorState, param: ParamId): ParamId[] => (state.touched.includes(param) ? state.touched : [...state.touched, param]);

/**
 * Клиентът избира опция. Изключена или непозната опция не се приема: състоянието остава същото. При параметър
 * с повече от един избор (`extras`) същата опция се включва и изключва.
 */
export function choose(ds: DoorDataset, state: DoorState, param: ParamId, optionId: string): DoorState {
  if (param === "wallRange") return state;
  const found = availability(ds, state, param).find((o) => o.option.id === optionId);
  if (multiParams.includes(param)) {
    const on = state.extras.includes(optionId);
    if (!on && (!found || found.status === "disabled")) return state;
    return settle(ds, { ...state, extras: on ? state.extras.filter((x) => x !== optionId) : [...state.extras, optionId], touched: touch(state, param) });
  }
  if (!found || found.status === "disabled") return state;
  const next = settle(ds, { ...state, values: { ...state.values, [param]: optionId }, touched: touch(state, param) });
  return param === "handleModel" ? withHandleColour(ds, next) : next;
}

/**
 * Цветът е част от дръжката: всяка дръжка има свои цветове и цената ѝ е за модел, цвят и заключване заедно.
 * Затова смяната на дръжката пази избрания цвят, ако новата дръжка го има, а иначе слага първия ѝ цвят от данните
 * (или този по подразбиране). Без това дръжката остава без цвят, редът ѝ е без цена и сборът изчезва, въпреки че
 * картата ѝ показва цена. Картата и редът минават през тази функция, затова не могат да се разминат.
 */
function withHandleColour(ds: DoorDataset, state: DoorState): DoorState {
  if (!applies(ds, state, "handleColour")) return state;
  const open = enabled(ds, state, "handleColour");
  const now = state.values.handleColour;
  if (now && open.some((o) => o.id === now)) return state;
  const fallback = ds.defaults.handleColour;
  const pick = (fallback && open.find((o) => o.id === fallback)) || open[0];
  const values = { ...state.values };
  if (pick) values.handleColour = pick.id;
  else delete values.handleColour;
  // цветът вече е на новата дръжка, не избор за старата
  return settle(ds, { ...state, values, touched: state.touched.filter((p) => p !== "handleColour") });
}

/** Избор на колекция: нищо не се записва, но ако избраният модел е от друга колекция, той се маха */
export function leaveModelOutside(ds: DoorDataset, state: DoorState, collectionId: string): DoorState {
  const model = optionOf(ds, "model", state.values.model);
  if (!model || model.group === collectionId) return state;
  const values = { ...state.values };
  delete values.model;
  return settle(ds, { ...state, values, touched: state.touched.filter((p) => p !== "model") });
}

export function setWall(ds: DoorDataset, state: DoorState, mm: number | null): DoorState {
  const wallMm = mm === null || !Number.isFinite(mm) ? null : Math.min(WALL_MM.max, Math.max(WALL_MM.min, Math.round(mm)));
  return settle(ds, { ...state, wallMm });
}

export const setQty = (state: DoorState, qty: number): DoorState => ({ ...state, qty: Number.isFinite(qty) ? Math.min(MAX_QTY, Math.max(1, Math.round(qty))) : 1 });

export interface Conflict {
  param: ParamId;
  optionId: string;
  label: string;
  reason: string;
}

/** Избори на клиента, които вече не са възможни. Не се поправят автоматично: решава ги клиентът. */
export function conflicts(ds: DoorDataset, state: DoorState): Conflict[] {
  const out: Conflict[] = [];
  for (const param of paramIds) {
    if (param === "wallRange" || !applies(ds, state, param)) continue;
    const chosen = multiParams.includes(param) ? state.extras : state.values[param] ? [state.values[param]!] : [];
    if (!chosen.length) continue;
    const open = availability(ds, state, param);
    for (const optionId of chosen) {
      const found = open.find((o) => o.option.id === optionId);
      if (!found) out.push({ param, optionId, label: optionId, reason: doorReasons.gone });
      else if (found.status === "disabled") out.push({ param, optionId, label: found.option.label, reason: found.reason ?? doorReasons.gone });
    }
  }
  return out;
}

/** Основните избори, които още липсват, в реда на стъпките */
export function missing(ds: DoorDataset, state: DoorState): ParamId[] {
  return BASIC_PARAMS.filter((param) => applies(ds, state, param) && optionsOf(ds, param).length > 0 && !state.values[param]);
}

/** Параметрите, чийто избор не е потвърден с правила от производителя: „уточнява се при запитване“ */
export function unconfirmed(ds: DoorDataset, state: DoorState): ParamId[] {
  const out: ParamId[] = [];
  for (const param of paramIds) {
    if (!applies(ds, state, param)) continue;
    if (param === "wallRange") {
      if (!wallRangeOf(ds, state.wallMm, state)) out.push(param);
      continue;
    }
    const chosen = multiParams.includes(param) ? state.extras : state.values[param] ? [state.values[param]!] : [];
    if (chosen.length && !isCovered(ds, state, param)) out.push(param);
    // бравата следва от начина на заключване: ако данните нямат брава за него, това също се уточнява
    if (param === "lock" && !chosen.length && optionsOf(ds, "lock").length) out.push(param);
  }
  return out;
}

/** Готова ли е конфигурацията за изпращане: нищо основно не липсва и няма противоречия */
export const isComplete = (ds: DoorDataset, state: DoorState): boolean => missing(ds, state).length === 0 && conflicts(ds, state).length === 0;
