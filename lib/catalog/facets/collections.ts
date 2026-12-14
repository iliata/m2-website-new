/**
 * Изгледът „По колекции“ на списъците (DECISIONS.md № 139). Чиста функция върху редовете на статичния индекс и
 * подбора от engine.run: същата рисува готовата страница на сървъра и списъка в браузъра.
 *
 * Колекция в списъка е:
 *  - група продукти с един и същ ключ на колекция (`row.g`, Баня), когато в обхвата на страницата са поне
 *    `minModels`; страницата ѝ е `<адрес на списъка>/kolektsiya/<ключ>`;
 *  - серия с поне `minModels` варианта (подове, стени, навън, врати): тя е колекцията, страницата ѝ е нейната.
 * Всичко друго остава обикновена карта на продукт. Филтрите важат и тук: колекцията се показва, ако поне един
 * неин модел минава, и казва колко от всички („3 от 12“).
 */
import { PAGE_SIZE, shownPrice } from "./engine";
import type { FacetResult, IndexRow, Sort } from "./types";

type Item = FacetResult["items"][number];

export interface CollectionCard {
  key: string;
  name: string;
  brand?: string;
  /** видът на продукта за човек (от първия модел) */
  type: string;
  href: string;
  /** всички модели в обхвата на страницата и колко минават филтрите */
  total: number;
  matched: number;
  /** как се казват моделите: „модела“, „декора“, „продукта“ */
  noun: "model" | "decor" | "product";
  /** най-ниската цена сред подходящите модели, с мярката ѝ */
  price?: [amount: number, unit: string];
  /** до три снимки на модели; `drawn`: чертеж, не снимка (вратите от конфигуратора) */
  preview: { src: string; pos?: string }[];
  layout: string;
  /** серия-колекция: редът ѝ (за „Нови“) */
  d?: number;
}

export type CollectionEntry = { col: CollectionCard; item?: undefined } | { item: Item; col?: undefined };

export interface CollectionView {
  /** при „Препоръчани“ по производител; иначе една група без заглавие */
  groups: { title: string; entries: CollectionEntry[] }[];
  page: number;
  pages: number;
  /** брой колекции и отделни продукти в целия подбор */
  collections: number;
  singles: number;
}

export interface CollectionOptions {
  /** адресът на списъка: към него се добавя `/kolektsiya/<ключ>` */
  base: string;
  /** надписите на колекциите: ключ → „Grohe Essence“ (от групата филтри „Колекция“) */
  labels: Record<string, string>;
  minModels: number;
  /** стойностите от пътя на страницата (подкатегория): обхватът, в който се броят всички модели */
  fixed?: Record<string, string[]>;
  page?: number;
  sort?: Sort;
  pageSize?: number;
  /** как се казва последната група (продукти без производител) */
  other: string;
}

/**
 * Групите важат само в списъка на една категория: в по-широк списък („Санитарен фаянс“ с всичките си подкатегории)
 * едно и също име на колекция е в няколко категории и няма един адрес.
 */
export const groupsApply = (categoryIds: Iterable<string>) => new Set(categoryIds).size <= 1;

/** Подразбиращият се изглед: по колекции, когато има поне три и в тях са поне 30% от продуктите */
export function defaultShow(stats: { groups: number; series: number; inCollections: number; products: number }): "kolektsii" | "produkti" | null {
  const collections = stats.groups + stats.series;
  if (collections < 2) return null;
  return collections >= 3 && stats.inCollections >= stats.products * 0.3 ? "kolektsii" : "produkti";
}

const variantsOf = (row: IndexRow) => row.vc ?? row.x.length;
const inScope = (row: IndexRow, fixed: Record<string, string[]> | undefined) =>
  !fixed || Object.entries(fixed).every(([key, values]) => row.f[key]?.some((value) => values.includes(value)));

/** Има ли в обхвата колекции: за да реши страницата кой изглед е подразбиращ се */
export function countCollections(rows: IndexRow[], minModels: number, fixed?: Record<string, string[]>): { groups: number; series: number; inCollections: number; products: number } {
  const sizes = new Map<string, number>();
  let series = 0;
  let products = 0;
  let inSeries = 0;
  for (const row of rows) {
    if (!inScope(row, fixed)) continue;
    // брои се в модели: серия с 20 модела тежи колкото 20 продукта
    products += variantsOf(row);
    if (row.g) sizes.set(row.g, (sizes.get(row.g) ?? 0) + 1);
    else if (variantsOf(row) >= minModels) { series++; inSeries += variantsOf(row); }
  }
  const groups = [...sizes.values()].filter((size) => size >= minModels);
  return { groups: groups.length, series, inCollections: inSeries + groups.reduce((sum, size) => sum + size, 0), products };
}

const cheapest = (prices: ([number, string] | undefined)[]): [number, string] | undefined => {
  const known = prices.filter((price): price is [number, string] => !!price);
  if (!known.length) return undefined;
  // мярката на повечето модели; цените в друга мярка не се сравняват с нея
  const units = new Map<string, number>();
  for (const [, unit] of known) units.set(unit, (units.get(unit) ?? 0) + 1);
  const unit = [...units].sort((a, b) => b[1] - a[1])[0][0];
  return known.filter((price) => price[1] === unit).reduce((best, price) => (price[0] < best[0] ? price : best));
};

/** Списъкът по колекции за един подбор. `matched` са ВСИЧКИ подходящи серии (engine.run с pageSize: Infinity). */
export function collectionView(rows: IndexRow[], matched: Item[], options: CollectionOptions): CollectionView {
  const { minModels, fixed, base, labels } = options;
  const sort = options.sort ?? "rec";
  const totals = new Map<string, number>();
  for (const row of rows) if (row.g && inScope(row, fixed)) totals.set(row.g, (totals.get(row.g) ?? 0) + 1);

  const groups = new Map<string, { card: CollectionCard; order: number }>();
  const entries: { entry: CollectionEntry; brand?: string; order: number }[] = [];
  matched.forEach((item, order) => {
    const { row, variants } = item;
    const key = row.g && (totals.get(row.g) ?? 0) >= minModels ? row.g : undefined;
    if (key) {
      let group = groups.get(key);
      if (!group) {
        group = { order, card: { key, name: labels[key] ?? row.n, brand: row.b, type: row.t, href: `${base}/kolektsiya/${key}`, total: totals.get(key)!, matched: 0, noun: "product", preview: [], layout: row.l } };
        groups.set(key, group);
        entries.push({ entry: { col: group.card }, brand: row.b, order });
      }
      const card = group.card;
      card.matched++;
      const lead = row.x[item.lead ?? variants[0] ?? 0];
      const image = lead?.im;
      if (image && card.preview.length < 3 && !card.preview.some((shot) => shot.src === image)) card.preview.push({ src: image, ...(lead.pos ? { pos: lead.pos } : {}) });
      card.price = cheapest([card.price, shownPrice(row, variants)]);
      if (row.d !== undefined) card.d = Math.max(card.d ?? 0, row.d);
      return;
    }
    if (variantsOf(row) >= minModels) {
      const shown = variants.map((index) => row.x[index]);
      const preview: CollectionCard["preview"] = [];
      for (const variant of shown) {
        const image = variant.im ?? variant.i0;
        if (image && preview.length < 3 && !preview.some((shot) => shot.src === image)) preview.push({ src: image, ...(variant.pos ? { pos: variant.pos } : {}) });
      }
      const card: CollectionCard = {
        key: row.id, name: row.n, brand: row.b, type: row.t, href: row.h, total: variantsOf(row),
        matched: variants.length,
        noun: row.vl === "Модел" ? "model" : "decor", price: cheapest(shown.map((variant) => variant.p)), preview, layout: row.l, d: row.d,
      };
      entries.push({ entry: { col: card }, brand: row.b, order });
      return;
    }
    entries.push({ entry: { item }, brand: row.b, order });
  });

  const priceOf = ({ entry }: (typeof entries)[number]) => (entry.col ? entry.col.price?.[0] : shownPrice(entry.item.row, entry.item.variants)?.[0]);
  const newest = ({ entry }: (typeof entries)[number]) => (entry.col ? entry.col.d : entry.item.row.d);
  let ordered = entries;
  let titled = false;
  if (sort === "asc" || sort === "desc") {
    const sign = sort === "asc" ? 1 : -1;
    ordered = [...entries].sort((a, b) => {
      const first = priceOf(a);
      const second = priceOf(b);
      if (first === undefined || second === undefined) return Number(first === undefined) - Number(second === undefined) || a.order - b.order;
      return (first - second) * sign || a.order - b.order;
    });
  } else if (sort === "novi") {
    ordered = [...entries].sort((a, b) => {
      const first = newest(a);
      const second = newest(b);
      if (first === undefined || second === undefined) return Number(first === undefined) - Number(second === undefined) || a.order - b.order;
      return second - first || a.order - b.order;
    });
  } else {
    // „Препоръчани“: по производител, във всеки първо колекциите (по име), после отделните продукти
    titled = true;
    ordered = [...entries].sort((a, b) => {
      if ((a.brand ?? "") !== (b.brand ?? "")) return !a.brand ? 1 : !b.brand ? -1 : a.brand.localeCompare(b.brand, "bg");
      if (!!a.entry.col !== !!b.entry.col) return a.entry.col ? -1 : 1;
      if (a.entry.col && b.entry.col) return a.entry.col.name.localeCompare(b.entry.col.name, "bg", { numeric: true }) || a.order - b.order;
      return a.order - b.order;
    });
  }

  const pageSize = options.pageSize ?? PAGE_SIZE;
  const pages = Math.max(1, Math.ceil(ordered.length / pageSize));
  const page = Math.min(options.page ?? 1, pages);
  const out: CollectionView["groups"] = [];
  for (const { entry, brand } of ordered.slice((page - 1) * pageSize, page * pageSize)) {
    const title = titled ? brand ?? options.other : "";
    const last = out.at(-1);
    if (last && last.title === title) last.entries.push(entry);
    else out.push({ title, entries: [entry] });
  }
  return { groups: out, page, pages, collections: entries.filter(({ entry }) => entry.col).length, singles: entries.filter(({ entry }) => entry.item).length };
}
