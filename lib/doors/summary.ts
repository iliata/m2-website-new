/**
 * Конфигурацията като четими редове на български: за прегледа, печата, писмата и панела. Чисти функции.
 * Имената идват от данните; кодовете на производителя се добавят само където данните ги носят и се показват
 * само на служителите (`code`, `mfr`).
 */
import { doorLockText, doorParamLabel, doorSideText, doorSummaryText, doorUnconfirmed } from "@/content/door-configurator";
import { applies, isCovered, isSliding, optionOf, wallRangeOf } from "./engine";
import { priceSummary } from "./pricing";
import { lockFunctions, type DoorDataset, type DoorState, type LockFunction, type ParamId } from "./types";

export interface SummaryLine {
  /** id на параметъра или „wall“, „qty“, „collection“ */
  key: string;
  label: string;
  value: string;
  /** „уточнява се при запитване“: изборът не е потвърден с правила от производителя */
  note?: string;
  /** кодът на производителя за опцията. Само за служителите */
  code?: string;
  /** името при производителя. Само за служителите */
  mfr?: string;
}

const isLockFunction = (v: string | undefined): v is LockFunction => lockFunctions.some((f) => f === v);

/** Редовете в реда на стъпките. Параметри без избор и опциите „няма“ се пропускат. */
export function describe(ds: DoorDataset, state: DoorState): SummaryLine[] {
  const out: SummaryLine[] = [];
  const opt = (param: ParamId) => (applies(ds, state, param) ? optionOf(ds, param, state.values[param]) : undefined);
  const noteOf = (param: ParamId) => (isCovered(ds, state, param) ? {} : { note: doorUnconfirmed });
  const push = (param: ParamId, label = doorParamLabel[param], value?: string) => {
    const o = opt(param);
    if (!o || (o.isNone && value === undefined)) return;
    out.push({ key: param, label, value: value ?? o.label, ...noteOf(param), ...(o.code ? { code: o.code } : {}), ...(o.mfrLabel ? { mfr: o.mfrLabel } : {}) });
  };

  const model = opt("model");
  const collection = ds.collections.find((c) => c.id === model?.group);
  if (collection) out.push({ key: "collection", label: doorSummaryText.collection, value: [ds.manufacturer, collection.line, collection.label].filter(Boolean).join(" ") });
  push("model");
  push("leafCount");
  push("construction");
  const two = !!opt("colour2");
  push("colour", two ? doorSummaryText.colourOutside : undefined);
  push("colour2");
  push("width");
  push("passiveModel");
  push("passiveWidth");
  push("height");
  const side = state.values.side;
  // пояснението с пантите важи само за отваряема врата; плъзгащата няма панти
  if ((side === "left" || side === "right") && !isSliding(state)) push("side", undefined, doorSideText[side].summary);
  else push("side");
  push("rebate");

  if (isSliding(state)) push("slidingSystem");
  else {
    push("frameType");
    const range = wallRangeOf(ds, state.wallMm, state);
    out.push({
      key: "wall",
      label: doorSummaryText.wall,
      value: state.wallMm === null ? doorSummaryText.wallUnknown : range ? doorSummaryText.wallRange(state.wallMm, range.label) : doorSummaryText.wallMm(state.wallMm),
      ...(range ? {} : { note: doorUnconfirmed }),
      ...(range?.code ? { code: range.code } : {}),
    });
    push("frameColour");
    push("architrave");
  }

  const fn = state.values.lockFunction;
  if (isLockFunction(fn)) {
    const o = opt("lockFunction");
    out.push({ key: "lockFunction", label: doorParamLabel.lockFunction, value: o?.label ?? doorLockText[fn].label, ...noteOf("lockFunction") });
    if (opt("lock")) push("lock");
    else if (ds.params.lock.length) out.push({ key: "lock", label: doorParamLabel.lock, value: doorUnconfirmed });
  }

  const handle = opt("handleModel");
  if (handle) {
    const colour = opt("handleColour");
    const escutcheon = isLockFunction(fn) && !handle.isNone ? doorLockText[fn].escutcheon : "";
    out.push({
      key: "handleModel",
      label: doorParamLabel.handleModel,
      value: handle.isNone ? handle.label : doorSummaryText.handleWith(handle.label, colour?.label ?? "", escutcheon),
      ...noteOf("handleModel"),
      ...(handle.code ? { code: handle.code } : {}),
      ...(handle.mfrLabel ? { mfr: handle.mfrLabel } : {}),
    });
  }

  for (const param of ["glass", "hinges", "ventilation", "edge", "application"] as const) push(param);
  if (applies(ds, state, "extras") && state.extras.length) {
    const chosen = state.extras.map((id) => optionOf(ds, "extras", id)).filter((o) => !!o);
    if (chosen.length) {
      const codes = chosen.map((o) => o.code).filter(Boolean);
      out.push({ key: "extras", label: doorParamLabel.extras, value: chosen.map((o) => o.label).join("; "), ...noteOf("extras"), ...(codes.length ? { code: codes.join(", ") } : {}) });
    }
  }
  out.push({ key: "qty", label: doorSummaryText.qty, value: doorSummaryText.qtyValue(state.qty) });
  return out;
}

/** Кратко име на вратата: „Sofia B.1, 15 светлосиво, 80 см“ */
export function shortName(ds: DoorDataset, state: DoorState): string {
  const name = (param: ParamId) => optionOf(ds, param, state.values[param])?.label;
  return [name("model"), name("colour"), name("width")].filter(Boolean).join(", ");
}

/**
 * Пълните символи на производителя за редовете от ценовата листа, които съвпадат точно с избора (ако листата ги
 * носи). Само за служителите. Празно, когато данните нямат символи: кодове не се съставят.
 */
export function priceCodes(ds: DoorDataset, state: DoorState): { label: string; code: string }[] {
  const prices = priceSummary(ds, state, true);
  if (prices.mode !== "priced") return [];
  return prices.lines.flatMap((l) => (l.code ? [{ label: l.label, code: l.code }] : []));
}
