/**
 * Съдържанието на статичните файлове за страниците с личен избор (DECISIONS.md № 146): справочникът по вариант
 * (`/idx/v.<кофа>.json`) и готовите подбори на помощника (`/idx/finder.<помещение>.<вид>.json`). Смята се при сборката
 * от каталога (lib/catalog), със същите функции, с които страниците се рисуваха на сървъра.
 */
import { rooms, type RoomId } from "@/content/rooms";
import {
  budgetsForKind, comparisonDetails, discoveryKind, discoveryMaterial, discoveryName, discoveryScope, discoverySize, kindsForRoom,
  looksForKind, shortlist, type DiscoveryChoice, type DiscoveryKind, type DiscoveryPick, type Look, type Need,
} from "./discovery";
import { finderFileName, finderKey, lookupBucket, lookupFileName, type FinderCard, type FinderFile, type LookupEntry, type LookupFile } from "./lookup-key";
import { priceText, variantName } from "./query";
import { CategoryTree, seriesHref } from "./routes";
import type { Series, Variant } from "./types";

/** Кои варианти могат да се пробват на снимка: решава го визуализаторът (lib/visualizer/studio-catalog.ts) */
export type Tryable = (series: Series, variant: Variant, kind: DiscoveryKind | undefined) => boolean;

export function lookupEntry(series: Series, variant: Variant, tree: CategoryTree, tryable: Tryable): LookupEntry {
  const kind = discoveryKind(series, tree);
  const entry: LookupEntry = { n: variantName(series, variant, ", "), c: variant.code, h: seriesHref(series, tree, variant) };
  if (variant.formatLabel) entry.s = variant.formatLabel;
  const image = variant.primaryImage ?? variant.images[0];
  if (image) entry.i = image;
  if (kind) {
    entry.k = kind;
    entry.d = discoveryName(series, variant, kind);
    const details: Record<string, string> = {};
    for (const [label, value] of Object.entries(comparisonDetails(series, variant, kind))) if (value) details[label] = value;
    entry.t = details;
  }
  if (tryable(series, variant, kind)) entry.y = 1;
  return entry;
}

/** Всички файлове на справочника: име → съдържание */
export function lookupFiles(all: Series[], tree: CategoryTree, tryable: Tryable): Map<string, LookupFile> {
  const files = new Map<string, LookupFile>();
  for (const series of all) for (const variant of series.variants) {
    const name = lookupFileName(lookupBucket(variant.id));
    let file = files.get(name);
    if (!file) files.set(name, (file = { v: 1, items: {} }));
    file.items[variant.id] = lookupEntry(series, variant, tree, tryable);
  }
  return files;
}

/** Двойките помещение + вид, при които помощникът има предпочитания (вкус, бюджет, условия) */
export function finderPairs(): { room: RoomId; kind: DiscoveryKind }[] {
  return rooms.flatMap(({ id }) => kindsForRoom(id).filter((kind) => looksForKind(kind).length > 0).map((kind) => ({ room: id, kind })));
}

export const finderFileNames = () => finderPairs().map(({ room, kind }) => finderFileName(room, kind));

/** Всички съчетания за един вид: без вкус и с всеки вкус × без бюджет и с всеки бюджет × условията (само при подовете) */
export function finderChoices(room: RoomId, kind: DiscoveryKind): DiscoveryChoice[] {
  const needSets: Need[][] = kind === "floors" ? [[], ["heating"], ["water"], ["heating", "water"]] : [[]];
  const out: DiscoveryChoice[] = [];
  for (const look of [undefined, ...looksForKind(kind)] as (Look | undefined)[])
    for (const budget of [undefined, ...budgetsForKind(kind)])
      for (const needs of needSets) out.push({ room, kind, look, budget, needs });
  return out;
}

export function finderCard({ series, variant }: DiscoveryPick, kind: DiscoveryKind, tree: CategoryTree, tryable: boolean): FinderCard {
  const card: FinderCard = {
    id: variant.id, seriesId: series.id, seriesName: series.name, code: variant.code,
    href: seriesHref(series, tree, variant), name: variantName(series, variant), title: discoveryName(series, variant, kind),
  };
  if (variant.colorName) card.colorName = variant.colorName;
  if (variant.price) card.price = priceText(variant.price);
  const context = [kind === "floors" && discoveryMaterial(series), discoverySize(series, variant, kind)].filter(Boolean).join(" · ");
  if (context) card.context = context;
  if (variant.images[0]) card.image = variant.images[0];
  if (tryable) card.tryable = 1;
  return card;
}

/**
 * Подборите за едно помещение и вид. `previews` са вариантите, които се пробват на снимка (подреждат се първи), а
 * `tryable` казва за коя карта стои „Пробвайте на снимка“: същите две неща, които страницата подаваше на сървъра.
 */
export function finderFile(all: Series[], tree: CategoryTree, room: RoomId, kind: DiscoveryKind, previews: ReadonlySet<string>, tryable: Tryable): FinderFile {
  const file: FinderFile = { v: 1, cards: {}, picks: {} };
  for (const choice of finderChoices(room, kind)) {
    file.picks[finderKey(choice)] = shortlist(all, tree, choice, previews).items.map((pick) => {
      file.cards[pick.variant.id] ??= finderCard(pick, kind, tree, tryable(pick.series, pick.variant, kind));
      return [pick.variant.id, ...pick.why];
    });
  }
  return file;
}

export { discoveryScope };
