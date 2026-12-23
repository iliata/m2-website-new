/**
 * Статичният индекс за филтрите (DECISIONS.md № 131): `/idx/<категория>.json`. При сборката всеки файл се записва
 * веднъж (generateStaticParams); в Cloudflare файловете са статични и се подават без Worker-а (scripts/cf-build.mjs,
 * wrangler.jsonc). При разработка се смятат при заявка, за да следват промените от панела.
 * В редовете няма нищо, което да не е на публичните страници: име, снимка, цена с ДДС и стойностите за филтрите.
 *
 * Тук са и файловете за страниците с личен избор (DECISIONS.md № 146): справочникът по вариант `v.<кофа>.json` за
 * сравнението и споделения проект и готовите подбори на помощника `finder.<помещение>.<вид>.json`.
 */
import { catalog } from "@/lib/catalog";
import { buildRows } from "@/lib/catalog/facets/build";
import { fileOf, filesOf } from "@/lib/catalog/facets/files";
import { buildSearchRows, SEARCH_CARDS, SEARCH_FILE, searchCardFiles, splitSearch } from "@/lib/catalog/facets/search-index";
import type { IndexFile } from "@/lib/catalog/facets/types";
import { finderFile, finderFileNames, finderPairs, lookupFiles, type Tryable } from "@/lib/catalog/lookup-build";
import { FINDER_FILE, finderFileName, LOOKUP_FILE } from "@/lib/catalog/lookup-key";
import { CategoryTree } from "@/lib/catalog/routes";
import { isFloorReady, visualizerFloors } from "@/lib/catalog/visualizer";
import { studioSurface } from "@/lib/visualizer/studio-catalog";

export const dynamic = "force-static";
export const dynamicParams = false;

async function load() {
  const [all, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
  return { all, tree: new CategoryTree(categories) };
}

/**
 * Двете части на търсенето се смятат заедно. При разработка едно търсене иска главния файл и няколко файла с карти
 * един след друг: сметнатото се пази, докато каталогът е същият (списъкът на сериите е нов след „Публикувай“ в панела).
 */
const searchMemo = new WeakMap<object, ReturnType<typeof splitSearch>>();
function searchParts(all: Parameters<typeof buildSearchRows>[0], tree: CategoryTree) {
  let value = searchMemo.get(all);
  if (!value) {
    value = splitSearch(buildSearchRows(all, tree));
    searchMemo.set(all, value);
  }
  return value;
}

/** „Пробвайте на снимка“: подът е над прага на визуализатора или продуктът е в студиото (стена, врата, санитария) */
const tryable: Tryable = (_series, variant, kind) => !!studioSurface(variant, "", kind === "floors" && isFloorReady(variant));

const lookupMemo = new WeakMap<object, ReturnType<typeof lookupFiles>>();
function lookupParts(all: Parameters<typeof lookupFiles>[0], tree: CategoryTree) {
  let value = lookupMemo.get(all);
  if (!value) {
    value = lookupFiles(all, tree, tryable);
    lookupMemo.set(all, value);
  }
  return value;
}

export async function generateStaticParams() {
  const { all, tree } = await load();
  return [...filesOf(all, tree), SEARCH_FILE, ...searchCardFiles(buildSearchRows(all, tree)), ...lookupParts(all, tree).keys(), ...finderFileNames()].map((name) => ({ file: `${name}.json` }));
}

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const name = (await params).file.replace(/\.json$/u, "");
  const { all, tree } = await load();
  // търсенето е на две части (search-index.ts): главният файл и картите по категории
  if (name === SEARCH_FILE) return Response.json(searchParts(all, tree).main);
  if (name.startsWith(`${SEARCH_CARDS}.`)) {
    const part = searchParts(all, tree).cards.get(name.slice(SEARCH_CARDS.length + 1));
    return part ? Response.json(part) : new Response("Not found", { status: 404 });
  }
  if (name.startsWith(`${LOOKUP_FILE}.`)) {
    const part = lookupParts(all, tree).get(name);
    return part ? Response.json(part) : new Response("Not found", { status: 404 });
  }
  if (name.startsWith(`${FINDER_FILE}.`)) {
    const pair = finderPairs().find(({ room, kind }) => finderFileName(room, kind) === name);
    if (!pair) return new Response("Not found", { status: 404 });
    // кое се подрежда първо: същото, което страницата подаваше на подбора (подовете над прага, иначе студиото)
    const previews = new Set(pair.kind === "floors"
      ? (await visualizerFloors()).map(({ variant }) => variant.id)
      : all.flatMap(({ variants }) => variants).filter((variant) => studioSurface(variant, "", false)).map(({ id }) => id));
    return Response.json(finderFile(all, tree, pair.room, pair.kind, previews, tryable));
  }
  const order = new Map(all.map((series, index) => [series.id, index]));
  const list = all.filter((series) => fileOf(series, tree) === name);
  if (!list.length) return new Response("Not found", { status: 404 });
  const body: IndexFile = { v: 1, rows: buildRows(list, tree, (series) => order.get(series.id) ?? 0).rows };
  return Response.json(body);
}
