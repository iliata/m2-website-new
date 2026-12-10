/**
 * Подбраните серии до един продукт, както ги чете страницата. Само за сървъра.
 * На парчета (Cloudflare Workers): адресите са сметнати предварително и се зареждат само тези серии.
 * Иначе: смятат се от сериите на раздела.
 */
import "server-only";
import { readDataFile, shardMode } from "@/lib/storage/data-files";
import { catalog } from "./index";
import { relatedFile, relatedIn, toneKey, type Related, type RelatedRecord } from "./related";
import type { CategoryTree } from "./routes";
import type { Series, Variant } from "./types";

export async function relatedSeries(s: Series, v: Variant, tree: CategoryTree): Promise<Related> {
  if (!shardMode()) return relatedIn(s, v, s.sectionId ? await catalog.listSeries({ sectionId: s.sectionId }) : [], tree);
  const text = await readDataFile(relatedFile(s.slug));
  const record = text ? (JSON.parse(text) as Record<string, RelatedRecord>)[s.slug] : undefined;
  if (!record) return { like: [], fromCollection: [], accessories: [] };
  const load = async (slugs: string[] = []) => (await Promise.all(slugs.map((slug) => catalog.getSeries(slug)))).filter((x): x is Series => !!x);
  const [like, fromCollection, accessories] = await Promise.all([load(record.like[toneKey(v)]), load(record.mates), load(record.acc)]);
  return { like, fromCollection, accessories };
}
