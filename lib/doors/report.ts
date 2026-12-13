/**
 * Отчет за един набор данни на конфигуратора: какво има и какво липсва по колекции. Чете се от панела при внасяне
 * и от `scripts/door-data.ts gaps`. Само бройки: никога цени и кодове.
 */
import type { DoorDataset, ParamId, PriceLineId, PriceRow } from "./types";
import { priceLineIds } from "./types";

export interface CollectionReport {
  id: string;
  label: string;
  models: number;
  /** модели с основна цена на крилото */
  priced: number;
  /** модели с чертеж за изгледа */
  sketched: number;
  /** има ли страница в каталога, от която се стига до конфигуратора */
  linked: boolean;
}

export interface DatasetReport {
  id: string;
  updatedAt: string;
  demo: boolean;
  collections: CollectionReport[];
  models: number;
  options: number;
  rules: number;
  /** параметри с поне един запис „потвърдено от производителя“ */
  covered: ParamId[];
  /** основни цени и доплащания по ред */
  prices: Record<PriceLineId, { base: number; surcharge: number }>;
  /** колекции без нито един модел с цена */
  unpriced: string[];
}

const pins = (row: PriceRow, param: string): string[] => row.when.filter((c) => c.param === param).flatMap((c) => c.in);

export function datasetReport(ds: DoorDataset): DatasetReport {
  const leafBase = ds.prices.filter((r) => r.line === "leaf" && r.kind === "base");
  const collections = ds.collections.map((c): CollectionReport => {
    const models = ds.params.model.filter((m) => m.group === c.id);
    const wholeCollection = leafBase.some((r) => pins(r, "collection").includes(c.id) && !pins(r, "model").length);
    return {
      id: c.id,
      label: [c.line, c.label].filter(Boolean).join(" "),
      models: models.length,
      priced: wholeCollection ? models.length : models.filter((m) => leafBase.some((r) => pins(r, "model").includes(m.id))).length,
      sketched: models.filter((m) => m.sketch && Object.keys(m.sketch).length > 0).length,
      linked: !!c.catalogSeries,
    };
  });
  const prices = Object.fromEntries(priceLineIds.map((line) => [line, { base: 0, surcharge: 0 }])) as DatasetReport["prices"];
  for (const row of ds.prices) prices[row.line][row.kind]++;
  return {
    id: ds.id,
    updatedAt: ds.updatedAt,
    demo: ds.demo,
    collections,
    models: ds.params.model.length,
    options: Object.values(ds.params).reduce((n, list) => n + list.length, 0),
    rules: ds.rules.length,
    covered: [...new Set(ds.coverage.map((c) => c.param))],
    prices,
    unpriced: collections.filter((c) => c.models > 0 && c.priced === 0).map((c) => c.label),
  };
}
