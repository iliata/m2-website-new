/**
 * Връзката между продукт от каталога и колекция (и модел) в конфигуратора на врати (DECISIONS.md № 124).
 *
 * Имената в каталога идват от стария сайт, а колекциите в конфигуратора от системата на производителя, затова се
 * сравняват нормализирани. Правилата са изброени тук и нищо не се отгатва: продукт без сигурно съвпадение не
 * получава бутон и отива в списъка за преглед (`scripts/door-catalog-match.ts`).
 *
 *  1. Изрична връзка в данните (`catalogSeries` на колекцията) печели.
 *  2. Иначе: марката на продукта започва с производителя на набора и съдържа линията на колекцията („Optimo“,
 *     „Premium“), а колекцията на продукта е същото име като колекцията в набора след нормализиране.
 *  3. Модел се избира предварително само когато е сигурен: колекцията има един-единствен модел или името на
 *     продукта съдържа кода на точно един неин модел. Иначе се отваря само колекцията.
 */
import type { DoorDataset } from "./types";

/** Едно и също име, написано различно: старият сайт ползва полските имена */
const ALIASES: Record<string, string> = { styl: "style", wenecja: "venice" };

/** Малки букви, без диакритика, интервали, точки и тирета; после познатите други изписвания */
export function normalizeDoorName(text: string): string {
  const plain = text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9а-я]/g, "");
  return ALIASES[plain] ?? plain;
}

export interface DoorCatalogProduct {
  slug: string;
  name: string;
  brand?: string | null;
  collection?: string | null;
  /** имената на вариантите: в тях може да е кодът на модела */
  variantNames?: string[];
}

export type DoorCatalogMatch =
  | { kind: "model"; collectionId: string; modelId: string; rule: string }
  | { kind: "collection"; collectionId: string; rule: string }
  | { kind: "none"; reason: string; review: boolean };

/** Кодът на модела без името на колекцията: „Sofia A.0“ → „a0“ */
const modelCode = (label: string, collectionLabel: string): string => {
  const rest = label.toLowerCase().startsWith(collectionLabel.toLowerCase()) ? label.slice(collectionLabel.length) : label;
  return normalizeDoorName(rest);
};

export function matchDoorProduct(ds: Pick<DoorDataset, "manufacturer" | "collections" | "params">, product: DoorCatalogProduct): DoorCatalogMatch {
  let collection = ds.collections.find((c) => c.catalogSeries === product.slug);
  let rule = "изрична връзка в данните";
  if (!collection) {
    const brand = normalizeDoorName(product.brand ?? "");
    if (!brand) return { kind: "none", reason: "продуктът няма марка и колекция в каталога (каса или плъзгаща система, не е врата)", review: false };
    if (!brand.startsWith(normalizeDoorName(ds.manufacturer))) return { kind: "none", reason: "марката не е на производителя на конфигуратора", review: false };
    if (!product.collection) return { kind: "none", reason: "продуктът няма колекция в каталога", review: true };
    const want = normalizeDoorName(product.collection);
    const found = ds.collections.filter((c) => normalizeDoorName(c.label) === want && (!c.line || brand.includes(normalizeDoorName(c.line))));
    if (found.length === 0) return { kind: "none", reason: `колекция „${product.collection}“ я няма в данните на конфигуратора за тази линия`, review: true };
    if (found.length > 1) return { kind: "none", reason: `името „${product.collection}“ отговаря на ${found.length} колекции`, review: true };
    collection = found[0];
    rule = "марка, линия и име на колекцията";
  }
  const models = ds.params.model.filter((m) => m.group === collection.id);
  if (models.length === 1) return { kind: "model", collectionId: collection.id, modelId: models[0].id, rule: `${rule}; колекцията има един модел` };
  // кодът на модела като отделна дума в името на продукта или на вариант (не в описанието)
  const words = new Set([product.name, ...(product.variantNames ?? [])].flatMap((t) => t.split(/[\s,;()/]+/)).map(normalizeDoorName));
  const named = models.filter((m) => {
    const code = modelCode(m.label, collection.label);
    return /[a-z]/.test(code) && /\d/.test(code) && words.has(code);
  });
  if (named.length === 1) return { kind: "model", collectionId: collection.id, modelId: named[0].id, rule: `${rule}; кодът на модела е в името` };
  return { kind: "collection", collectionId: collection.id, rule: `${rule}; ${models.length} модела, продуктът е за цялата колекция` };
}

/** Адресът на конфигуратора за продукта: с модела, само с колекцията, или нищо */
export function doorConfiguratorQuery(match: DoorCatalogMatch): string | null {
  if (match.kind === "model") return `m=${encodeURIComponent(match.modelId)}`;
  if (match.kind === "collection") return `kol=${encodeURIComponent(match.collectionId)}`;
  return null;
}
