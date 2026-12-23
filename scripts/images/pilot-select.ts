/**
 * Пилотът на огледалото: по една снимка на подкатегория (вратите — най-много 5, без Barański), една от блога и
 * една от визуалните инструменти; 5 близки снимки на декор от подовете получават и 1200 px q80 за сравнение.
 * Взима водещата снимка на картата (lib/catalog/images.ts), за да се вижда и в списъка, и на продуктовата страница.
 * Редува „мостра“ и „в стая“, когато подкатегорията има и двете.
 *   npx tsx --conditions=react-server scripts/images/pilot-select.ts [изход=D:/dev-cache/image-mirror/pilot.json]
 */
import { readFileSync, writeFileSync } from "node:fs";

const OUT = process.argv[2] || "D:/dev-cache/image-mirror/pilot.json";
const OLD = /^https:\/\/m2-bg\.com\/img\//;
const DOOR_CAP = 5;

async function main() {
  const { sourceCatalog } = await import("../../lib/catalog");
  const { cardImages, leadVariant } = await import("../../lib/catalog/images");
  const { CategoryTree, seriesHref, anyCategoryHref, isListed } = await import("../../lib/catalog/routes");
  const { productLayout } = await import("../../lib/catalog/presentation");
  const [categories, all] = await Promise.all([sourceCatalog.categories(), sourceCatalog.listSeries()]);
  const tree = new CategoryTree(categories);
  const catName = new Map(categories.map((c) => [c.id, c]));
  const bad = new Set(JSON.parse(readFileSync("D:/dev-cache/image-mirror/sample-head.json", "utf8")).filter((r: { status: number }) => r.status !== 200).map((r: { url: string }) => r.url));

  type Item = { url: string; kind: string; section: string; category: string; categoryHref?: string; series?: string; seriesHref?: string; role: string; q80?: boolean };
  const items: Item[] = [];
  const used = new Set<string>();
  const byCategory = new Map<string, typeof all>();
  for (const s of all) {
    if (/baranski|barański/i.test(s.brand ?? "") || !isListed(s)) continue;
    const list = byCategory.get(s.categoryId) ?? [];
    list.push(s);
    byCategory.set(s.categoryId, list);
  }
  let doors = 0;
  let flip = 0;
  const order = [...byCategory.keys()].sort();
  for (const categoryId of order) {
    const list = byCategory.get(categoryId)!;
    const section = list[0].sectionId ?? "";
    if (section === "doors" && doors >= DOOR_CAP) continue;
    const want = flip % 2 === 0 ? "product" : "scene";
    const pick = (role?: string) => {
      for (const s of list) {
        const layout = productLayout(s, tree);
        const v = leadVariant(s.variants, layout);
        if (!v) continue;
        const card = cardImages(v, layout);
        if (!card.primary || !OLD.test(card.primary) || used.has(card.primary) || bad.has(card.primary)) continue;
        if (role && card.lead !== role) continue;
        return { s, v, url: card.primary, role: card.lead };
      }
      return null;
    };
    const hit = pick(want) ?? pick();
    if (!hit) continue;
    flip++;
    if (section === "doors") doors++;
    used.add(hit.url);
    const category = catName.get(categoryId);
    items.push({
      url: hit.url, kind: "catalog", section, category: category?.name ?? categoryId,
      categoryHref: category ? anyCategoryHref(category, tree) : undefined,
      series: hit.s.name, seriesHref: seriesHref(hit.s, tree), role: hit.role,
    });
  }

  // 5 близки снимки на декор от подовете (дърво и камък: ламинат, паркет, винил, хибрид): q80 до q75
  const DECOR = new Set(["laminate", "parquet", "vinyl", "hybrid"]);
  const decorOf = (name?: string) => all.find((s) => s.name === name);
  const isDecor = (s?: (typeof all)[number]) => !!s && DECOR.has(String(s.characteristics?.material?.value));
  let closeups = items.filter((i) => i.section === "floors" && i.role === "product" && isDecor(decorOf(i.series)));
  for (const s of all) {
    if (closeups.length >= 5) break;
    if (s.sectionId !== "floors" || !isDecor(s) || closeups.some((c) => c.series?.split(" ")[0] === s.brand)) continue;
    const layout = productLayout(s, tree);
    const v = leadVariant(s.variants, layout);
    const card = v && cardImages(v, layout);
    if (!card?.primary || card.lead !== "product" || !OLD.test(card.primary) || used.has(card.primary) || bad.has(card.primary)) continue;
    used.add(card.primary);
    const category = catName.get(s.categoryId);
    const item = { url: card.primary, kind: "catalog", section: "floors", category: category?.name ?? s.categoryId, categoryHref: category ? anyCategoryHref(category, tree) : undefined, series: s.name, seriesHref: seriesHref(s, tree), role: "product" };
    items.push(item);
    closeups = [...closeups, item];
  }
  for (const item of closeups.slice(0, 5)) item.q80 = true;

  // блогът: първата водеща снимка на публикация, която отговаря
  const posts = JSON.parse(readFileSync("data/posts.json", "utf8")) as { slug: string; title?: string; image?: string }[];
  const post = posts.find((p) => p.image && OLD.test(p.image) && !bad.has(p.image) && !used.has(p.image));
  if (post?.image) {
    used.add(post.image);
    items.push({ url: post.image, kind: "blog", section: "blog", category: "Блог", series: post.title ?? post.slug, seriesHref: `/blog/${post.slug}`, role: "scene" });
  }

  // визуалните инструменти: миниатюрата на под във визуализатора (variant.images[0] на дъска с изрязан атлас)
  const floorsViz = JSON.parse(readFileSync("data/visualizer/floors.json", "utf8")) as Record<string, unknown>;
  outer: for (const s of all) {
    if (s.sectionId !== "floors") continue;
    for (const v of s.variants) {
      const src = v.images[0];
      if (floorsViz[v.id] && src && OLD.test(src) && !used.has(src) && !bad.has(src)) {
        used.add(src);
        items.push({ url: src, kind: "visualizer", section: "visualizer", category: "Визуализатор (миниатюра на под)", series: s.name, seriesHref: "/vizualizator", role: "product" });
        break outer;
      }
    }
  }

  writeFileSync(OUT, JSON.stringify({ items }, null, 1));
  const bySection: Record<string, number> = {};
  for (const i of items) bySection[i.section] = (bySection[i.section] ?? 0) + 1;
  console.log(JSON.stringify({ total: items.length, bySection, q80: items.filter((i) => i.q80).length, out: OUT }, null, 1));
}
main();
