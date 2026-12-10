/**
 * Кешът на каталожния индекс за агента (docs/AGENT_CONTRACT.md §5.7). Индексът е около 7300 реда и близо 3 MB:
 * смята се веднъж и се пази в паметта заедно с ETag, докато каталогът не се смени.
 *
 * Кога се смята наново:
 * - при „Публикувай“ в панела: `invalidateAgentCatalogIndex()` се вика от същото място, което зарежда наново
 *   публичните страници (`refreshSite` в lib/admin/catalog/actions.ts);
 * - когато данните зад него вече са други обекти (нов `data/catalog.json` при разработка, сменен файл с
 *   публикуваното): предпазна мрежа, ако публикуването е станало в друг процес.
 *
 * proxy.ts и сървърните действия на панела са отделни сборки в един процес и не делят променливи на модул, затова
 * броячът на публикуванията е в `globalThis`. При няколко сървъра трябва общ сигнал (базата), зад същата функция.
 *
 * Без Next и без „server-only“: зависимостите идват отвън, за да се тества.
 */
import { catalogIndexItems, catalogSnapshot, type CatalogSnapshot } from "./agent-index";
import type { PublishedSiteData } from "./site-fields";
import type { Category, Series } from "./types";

const slot = Symbol.for("m2.agent-catalog.index-generation");
const shared = globalThis as typeof globalThis & { [slot]?: { generation: number } };
const state = () => (shared[slot] ??= { generation: 0 });

/** След промяна, която излиза на сайта: следващата заявка на агента смята индекса наново */
export function invalidateAgentCatalogIndex(): void {
  state().generation += 1;
}

export const catalogIndexGeneration = () => state().generation;

export interface CatalogIndexInputs {
  categories: Category[];
  series: Series[];
  published: PublishedSiteData;
}

export interface CatalogIndexCacheDeps {
  /** данните на каталога; същите обекти, докато нищо не е сменено */
  load: () => Promise<CatalogIndexInputs>;
  /** вика се веднъж след всяко публикуване, преди четенето: източникът да погледне файла си веднага */
  refresh?: () => void;
  generation?: () => number;
}

export type CatalogIndexCache = (origin: string, priceDay?: string) => Promise<CatalogSnapshot>;

export function createCatalogIndexCache(deps: CatalogIndexCacheDeps): CatalogIndexCache {
  const generationOf = deps.generation ?? catalogIndexGeneration;
  let seen = generationOf();
  const held = new Map<boolean, { origin: string; priceDay?: string; inputs: CatalogIndexInputs; snapshot: CatalogSnapshot }>();
  return async (origin, priceDay) => {
    const generation = generationOf();
    if (generation !== seen) {
      seen = generation;
      held.clear();
      deps.refresh?.();
    }
    const inputs = await deps.load();
    const priced = priceDay !== undefined;
    const cached = held.get(priced);
    if (cached && cached.origin === origin && cached.priceDay === priceDay && cached.inputs.categories === inputs.categories && cached.inputs.series === inputs.series
      && cached.inputs.published === inputs.published) return cached.snapshot;
    const snapshot = catalogSnapshot(catalogIndexItems(inputs.categories, inputs.series, inputs.published, origin, priceDay));
    // публикуване по време на смятането: резултатът се връща, но не се пази
    if (generationOf() === generation) held.set(priced, { origin, priceDay, inputs, snapshot });
    return snapshot;
  };
}
