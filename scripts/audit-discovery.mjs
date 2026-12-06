import { readFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const products = load("products");
const categories = load("categories");
const { series } = load("catalog");
const vars = series.flatMap((item) => item.variants);
const norm = (value) => (value ?? "").trim().toLowerCase().replace(/\s+/gu, " ");

function overlap(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const value = key(row);
    if (!value) continue;
    groups.set(value, (groups.get(value) ?? 0) + 1);
  }
  const repeats = [...groups.values()].filter((count) => count > 1);
  return { groups: repeats.length, records: repeats.reduce((n, count) => n + count, 0) };
}

const has = (rows, check) => rows.filter(check).length;
const fact = (row, key) => row.characteristics[key]?.confident === true;
console.log(JSON.stringify({
  raw: {
    products: products.length, categories: categories.length,
    codes: has(products, (p) => norm(p.code)),
    descriptions: has(products, (p) => norm(p.description)),
    attributes: has(products, (p) => Object.keys(p.attributes ?? {}).length),
    repeatedCode: overlap(products, (p) => norm(p.code)),
    repeatedName: overlap(products, (p) => norm(p.name)),
    repeatedMainImage: overlap(products, (p) => p.images[0]),
    sameSectionNameBrandImage: overlap(products, (p) => p.images[0] && JSON.stringify([p.sectionId, norm(p.name), norm(p.brand), p.images[0]])),
  },
  series: {
    total: series.length, multi: has(series, (s) => s.variants.length > 1),
    variants: vars.length,
    sections: Object.fromEntries([...new Set(series.map((s) => s.sectionId))].map((id) => [id, has(series, (s) => s.sectionId === id)])),
    brand: has(series, (s) => norm(s.brand)),
    material: has(series, (s) => fact(s, "material")),
    rooms: has(series, (s) => fact(s, "rooms") && s.characteristics.rooms.value.length),
    roomsByType: has(series, (s) => s.roomsByType?.length),
    moisture: has(series, (s) => fact(s, "moisture")),
    heating: has(series, (s) => fact(s, "underfloorHeating")),
    durability: has(series, (s) => fact(s, "durability")),
  },
  variantCoverage: {
    photo: has(vars, (v) => v.images.length),
    colorName: has(vars, (v) => norm(v.colorName)),
    confidentTone: has(vars, (v) => v.tone?.confident),
    price: has(vars, (v) => v.price != null),
    size: has(vars, (v) => v.formatLabel || Object.values(v.format).some((value) => value != null)),
    code: has(vars, (v) => norm(v.code)),
  },
  bathCategories: categories.filter((c) => c.sectionId === "bath").map(({ id, slug, name }) => [id, slug, name, has(series, (s) => s.categoryId === id)]).filter((entry) => entry[3]),
}, null, 2));
