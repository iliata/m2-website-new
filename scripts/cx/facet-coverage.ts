/**
 * Покритие на данните за филтрите (Фаза 3 на задачата за клиентското преживяване): за всяка категория от първо
 * ниво (и подкатегориите на „Санитарен фаянс“) — колко серии имат всяка характеристика и колко различни стойности.
 *   npx tsx --conditions=react-server scripts/cx/facet-coverage.ts > reports/facet-coverage.txt
 */
import "../env-d";
import { sourceCatalog as catalog } from "../../lib/catalog";
import { CategoryTree, isListed } from "../../lib/catalog/routes";

async function main() {
  const tree = new CategoryTree(await catalog.categories());
  const all = (await catalog.listSeries()).filter(isListed);
  const groups = new Map<string, typeof all>();
  for (const s of all) {
    const root = tree.root(s.categoryId);
    let key = `${s.sectionId} / ${root?.name ?? "?"} (${root?.id})`;
    if (root?.id === "cat-280") {
      let node = tree.get(s.categoryId);
      while (node && node.parentId && node.parentId !== root.id) node = tree.get(node.parentId);
      key += ` / ${node && node.id !== root.id ? `${node.name} (${node.id})` : "(пряко)"}`;
    }
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  for (const [key, list] of [...groups].sort()) {
    const n = list.length;
    console.log(`\n## ${key} — ${n} серии, ${list.reduce((a, s) => a + s.variants.length, 0)} варианта`);
    const stat = new Map<string, Map<string, number>>();
    const add = (name: string, value: unknown) => {
      if (value === undefined || value === null || value === "") return;
      const m = stat.get(name) ?? new Map();
      const v = String(value);
      m.set(v, (m.get(v) ?? 0) + 1);
      stat.set(name, m);
    };
    for (const s of list) {
      for (const [k, v] of Object.entries(s.attributes)) add(`attr:${k}`, v.trim());
      const c = s.characteristics;
      for (const k of ["material", "plankKind", "durability", "moisture", "underfloorHeating", "thicknessMm"] as const) if (c[k]?.confident) add(`char:${k}`, JSON.stringify(c[k]!.value));
      if (c.durability?.note) add("char:durability.note", c.durability.note);
      add("brand", s.brand);
      add("collection", s.collection);
      add("segments", s.segments?.length ? s.segments.join(",") : undefined);
      add("productType", s.productType);
      add("price", s.priceFrom ? `${s.priceFrom.currency}/${s.priceFrom.unit}` : undefined);
      add("promo", s.variants.some((v) => v.isPromo) ? "да" : undefined);
      add("tone", s.variants.some((v) => v.tone?.confident) ? "има" : undefined);
      add("fmt:width", s.variants.some((v) => v.format.widthMm) ? "има" : undefined);
      add("fmt:length", s.variants.some((v) => v.format.lengthMm || v.format.lengthRangeMm) ? "има" : undefined);
      add("fmt:thickness", s.variants.some((v) => v.format.thicknessMm?.length) ? "има" : undefined);
      add("colorName", s.variants.some((v) => v.colorName) ? "има" : undefined);
    }
    for (const [name, values] of [...stat].sort((a, b) => [...b[1].values()].reduce((x, y) => x + y, 0) - [...a[1].values()].reduce((x, y) => x + y, 0))) {
      const have = [...values.values()].reduce((x, y) => x + y, 0);
      const top = [...values].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([v, k]) => `${v.slice(0, 26)}·${k}`).join(" | ");
      console.log(`${String(Math.round((have / n) * 100)).padStart(3)}% ${name} [${values.size}] ${top}`);
    }
  }
}
main();
