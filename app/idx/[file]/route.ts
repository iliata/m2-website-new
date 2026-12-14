/**
 * Статичният индекс за филтрите (DECISIONS.md № 131): `/idx/<категория>.json`. При сборката всеки файл се записва
 * веднъж (generateStaticParams); в Cloudflare файловете са статични и се подават без Worker-а (scripts/cf-build.mjs,
 * wrangler.jsonc). При разработка се смятат при заявка, за да следват промените от панела.
 * В редовете няма нищо, което да не е на публичните страници: име, снимка, цена с ДДС и стойностите за филтрите.
 */
import { catalog } from "@/lib/catalog";
import { buildRows } from "@/lib/catalog/facets/build";
import { fileOf, filesOf } from "@/lib/catalog/facets/files";
import { buildSearchRows, SEARCH_CARDS, SEARCH_FILE, searchCardFiles, splitSearch } from "@/lib/catalog/facets/search-index";
import type { IndexFile } from "@/lib/catalog/facets/types";
import { CategoryTree } from "@/lib/catalog/routes";

export const dynamic = "force-static";
export const dynamicParams = false;

async function load() {
  const [all, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
  return { all, tree: new CategoryTree(categories) };
}

/**
 * Двете части на търсенето се смятат заедно. При разработка едно търсене иска главния файл и няколко файла с карти
 * един след друг: сметнатото се пази за няколко секунди, за да не се смята целият каталог за всеки от тях.
 */
let searchMemo: { at: number; value: ReturnType<typeof splitSearch> } | null = null;
function searchParts(all: Parameters<typeof buildSearchRows>[0], tree: CategoryTree) {
  if (!searchMemo || Date.now() - searchMemo.at > 15_000) searchMemo = { at: Date.now(), value: splitSearch(buildSearchRows(all, tree)) };
  return searchMemo.value;
}

export async function generateStaticParams() {
  const { all, tree } = await load();
  return [...filesOf(all, tree), SEARCH_FILE, ...searchCardFiles(buildSearchRows(all, tree))].map((name) => ({ file: `${name}.json` }));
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
  const order = new Map(all.map((series, index) => [series.id, index]));
  const list = all.filter((series) => fileOf(series, tree) === name);
  if (!list.length) return new Response("Not found", { status: 404 });
  const body: IndexFile = { v: 1, rows: buildRows(list, tree, (series) => order.get(series.id) ?? 0).rows };
  return Response.json(body);
}
