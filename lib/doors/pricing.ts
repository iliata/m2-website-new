/**
 * Цената на конфигурираната врата (DECISIONS.md № 98–99). Чисти функции.
 *
 * ДДС и закръглянето са САМО тук (`retailCents`): дребната цена е листовата × коефициента, после ДДС, закръглена
 * до стотинка за всеки ред. Сборът е сбор на вече закръглените редове, затова винаги е равен на показаното.
 *
 * Правилото срещу скрити пропуски: ако за избран компонент или избрана опция с влияние върху цената няма ред в
 * листата, този ред е „цена при запитване“ и ОБЩА СУМА НЯМА. Сума, която мълчаливо пропуска част, не се показва.
 */
import { doorPriceText } from "@/content/door-configurator";
import { BASIC_PARAMS, applies, holds, isSliding, optionOf, optionsOf, valuesOf } from "./engine";
import { multiParams, priceLineIds, type DoorDataset, type DoorPricing, type DoorState, type ParamId, type PriceLineId, type PriceRow } from "./types";

/** Дребната цена с ДДС в стотинки за листова цена без ДДС */
export function retailCents(list: number, pricing: Pick<DoorPricing, "coefficient" | "vatRate">): number {
  // toFixed маха двоичния шум (382.22 × 1.2 × 100 = 45866.399999…), после закръгляне до стотинка, половинките нагоре
  return Math.round(Number((list * pricing.coefficient * (1 + pricing.vatRate) * 100).toFixed(4)));
}

export interface PriceLine {
  /** „leaf“, „leaf:glass:black“… */
  id: string;
  line: PriceLineId;
  label: string;
  /** стотинки с ДДС за една врата; null → цена при запитване */
  cents: number | null;
  /** доплащане към компонента, не самият компонент */
  surcharge: boolean;
  /** цена няма, защото клиентът още не е направил този основен избор (не защото липсва в листата) */
  pending?: true;
  /** символът на производителя за реда, ако листата го носи. Само за служителите */
  code?: string;
}

export type PriceSummary =
  /** цените са изключени за сайта или данните са дошли без листа */
  | { mode: "hidden" }
  | {
      mode: "priced";
      lines: PriceLine[];
      /** сборът за една врата; null → поне един ред е „при запитване“ или още няма избран модел */
      perDoorCents: number | null;
      /** сборът за всички врати */
      totalCents: number | null;
      qty: number;
      /** има ли ред без цена */
      hasUnknown: boolean;
      provisional: boolean;
    };

const best = (rows: PriceRow[]): PriceRow | undefined => rows.reduce<PriceRow | undefined>((top, row) => (!top || row.when.length > top.when.length ? row : top), undefined);

const hasLine = (ds: DoorDataset, state: DoorState, line: PriceLineId): boolean => {
  // цената започва от крилото: преди да има избран модел, няма редове (касата по подразбиране не е избор)
  if (!state.values.model) return false;
  const sliding = isSliding(state);
  if (line === "leaf") return true;
  if (line === "passive") return state.values.leafCount === "double" && !!state.values.passiveModel;
  if (line === "frame") return !sliding && !!state.values.frameType;
  if (line === "sliding") return sliding && !!state.values.slidingSystem;
  const handle = optionOf(ds, "handleModel", state.values.handleModel);
  return !!handle && !handle.isNone;
};

function lineLabel(ds: DoorDataset, state: DoorState, line: PriceLineId): string {
  const name = (param: ParamId) => optionOf(ds, param, state.values[param])?.label ?? "";
  if (line === "leaf") return `${doorPriceText.line.leaf} ${name("model")}`.trim();
  if (line === "passive") return `${doorPriceText.line.passive} ${name("passiveModel")}`.trim();
  if (line === "frame") return `${doorPriceText.line.frame}: ${name("frameType")}`;
  if (line === "sliding") return `${doorPriceText.line.sliding}: ${name("slidingSystem")}`;
  return `${doorPriceText.line.handle} ${name("handleModel")}`.trim();
}

function linesOf(ds: DoorDataset, state: DoorState, line: PriceLineId): PriceLine[] {
  const rows = ds.prices.filter((r) => r.line === line && holds(ds, state, r.when));
  const base = best(rows.filter((r) => r.kind === "base"));
  const out: PriceLine[] = [{ id: line, line, label: lineLabel(ds, state, line), cents: base ? retailCents(base.list, ds.pricing) : null, surcharge: false, ...(base?.code ? { code: base.code } : {}) }];
  // без основна цена доплащанията не се изреждат: целият компонент е „при запитване“
  if (!base) return out;
  const pinned = new Set(base.when.map((c) => c.param));
  for (const param of ds.pricing.priced[line] ?? []) {
    if (pinned.has(param) || !applies(ds, state, param)) continue;
    const values = valuesOf(ds, state, param);
    // параметър, от който зависи цената, но още няма стойност (напр. стената не е измерена): редът е без цена
    if (!values.length && !multiParams.includes(param) && optionsOf(ds, param).length) {
      out.push({ id: `${line}:${param}`, line, label: doorPriceText.param[param] ?? param, cents: null, surcharge: true, ...(BASIC_PARAMS.includes(param) ? { pending: true as const } : {}) });
      continue;
    }
    for (const value of values) {
      const option = optionOf(ds, param, value);
      if (!option || option.isNone) continue;
      const extra = best(rows.filter((r) => r.kind === "surcharge" && r.param === param && r.when.some((c) => c.param === param && c.in.includes(value))));
      // доплащане 0 значи „включено в цената“: не се показва като отделен ред
      if (extra && extra.list === 0) continue;
      out.push({ id: `${line}:${param}:${value}`, line, label: `${doorPriceText.param[param] ?? param}: ${option.label}`, cents: extra ? retailCents(extra.list, ds.pricing) : null, surcharge: true, ...(extra?.code ? { code: extra.code } : {}) });
    }
  }
  return out;
}

/** Редовете на цената и сборът. `showPrices: false` → сайтът не показва цени в конфигуратора. */
export function priceSummary(ds: DoorDataset, state: DoorState, showPrices = true): PriceSummary {
  if (!showPrices || ds.prices.length === 0) return { mode: "hidden" };
  const lines = priceLineIds.filter((line) => hasLine(ds, state, line)).flatMap((line) => linesOf(ds, state, line));
  const hasUnknown = lines.some((l) => l.cents === null);
  const perDoorCents = lines.length && !hasUnknown ? lines.reduce((sum, l) => sum + (l.cents ?? 0), 0) : null;
  return { mode: "priced", lines, perDoorCents, totalCents: perDoorCents === null ? null : perDoorCents * state.qty, qty: state.qty, hasUnknown, provisional: ds.pricing.provisional };
}

/** „458,66“: сума в евро от стотинки, с десетична запетая */
export const centsText = (cents: number): string => (cents / 100).toLocaleString("bg-BG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Данните без ценовата листа: за браузъра, когато цените са изключени за сайта */
export const withoutPrices = (ds: DoorDataset): DoorDataset => ({ ...ds, prices: [] });
