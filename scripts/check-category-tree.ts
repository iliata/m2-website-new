/**
 * Дървото на категориите срещу менюто на стария сайт (правило на собственика № 88): същите имена, подредба и
 * родители; всеки продукт в категорията, която има на m2-bg.com. Без мрежа.
 *
 *   npx tsx scripts/check-category-tree.ts           → таблицата в docs/CATEGORY-AUDIT.md; изход 1 при необяснена разлика
 *
 * Еталонът:
 *  - data/old-site-menu.json      менюто „Продукти“ на стария сайт (имената, редът, адресите)
 *  - data/categories.source.json  категориите от изтеглянето (родителите)
 *  - data/products.json           категорията на всеки продукт на стария сайт и полето му „Тип“
 * Новият сайт: data/categories.json, data/catalog.json, content/menu.ts.
 *
 * Одобрените разлики (DECISIONS.md № 88) се обясняват в таблицата; всичко друго е „необяснено“.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { menuPanels } from "../content/menu";
import type { CategoryStructure } from "../lib/catalog/category-structure";
import { CategoryTree, anyCategoryHref } from "../lib/catalog/routes";
import type { Category, Product, Series } from "../lib/catalog/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = <T>(rel: string) => JSON.parse(readFileSync(path.join(ROOT, rel), "utf8")) as T;

const menu = read<{ items: { id: string; name: string; path: string }[] }>("data/old-site-menu.json").items;
const source = read<Category[]>("data/categories.source.json");
const products = read<Product[]>("data/products.json");
const { series, excluded } = read<{ series: Series[]; excluded: { id: string; name: string; reason: string }[] }>("data/catalog.json");
const categories = read<Category[]>("data/categories.json");
const rules = read<CategoryStructure>("data/category-structure.json");
const tree = new CategoryTree(categories);
const sourceById = new Map(source.map((c) => [c.id, c]));

const norm = (s: string) => s.toLocaleUpperCase("bg").replace(/\s+/g, " ").replace(/\(\s+/g, "(").trim();
const unexplained: string[] = [];

// 1. имената, родителите и редът на категориите
for (const c of categories) {
  const was = sourceById.get(c.id);
  if (!was) unexplained.push(`Категория „${c.name}“ (${c.id}) я няма на стария сайт`);
  else if (was.name !== c.name || was.parentId !== c.parentId || was.order !== c.order || was.sectionId !== c.sectionId)
    unexplained.push(`Категория ${c.id}: име, родител или ред се различава от стария сайт`);
}
for (const m of menu) {
  const c = tree.get(m.id);
  const empty = rules.emptyOldCategories.items.find((e) => e.id === m.id);
  if (!c && !empty) unexplained.push(`„${m.name}“ (${m.path}) от менюто на стария сайт липсва`);
  if (c && norm(c.name) !== norm(m.name)) unexplained.push(`${m.id}: името „${c.name}“ не е „${m.name}“ от менюто на стария сайт`);
}

// 2. къде е всеки продукт: очакваната категория (стария сайт и „Тип“) срещу новата
const childIdsOf = (id: string) => new Set(categories.filter((c) => c.parentId === id).map((c) => c.id));
const typeParents = new Set(rules.typeToChild.parents);
const childByName = new Map<string, Map<string, string>>();
for (const p of typeParents) childByName.set(p, new Map(categories.filter((c) => c.parentId === p).map((c) => [norm(c.name), c.id])));
const expectedOf = (p: Product): { id: string; byType: boolean } => {
  if (!typeParents.has(p.categoryId) || (p.listedIn ?? []).some((id) => childIdsOf(p.categoryId).has(id))) return { id: p.categoryId, byType: false };
  const type = typeof p.attributes?.["Тип"] === "string" ? (p.attributes["Тип"] as string) : "";
  const child = childByName.get(p.categoryId)?.get(norm(type));
  return child ? { id: child, byType: true } : { id: p.categoryId, byType: false };
};
const byVariant = new Map(series.flatMap((s) => s.variants.map((v) => [v.id, s] as const)));
const excludedIds = new Map(excluded.map((e) => [e.id, e.reason]));

type Row = { old: number; listed: number; byTypeIn: number; byTypeOut: number; services: number; accessories: number; clearance: number };
const rows = new Map<string, Row>();
const row = (id: string) => {
  let r = rows.get(id);
  if (!r) rows.set(id, (r = { old: 0, listed: 0, byTypeIn: 0, byTypeOut: 0, services: 0, accessories: 0, clearance: 0 }));
  return r;
};
const CLEARANCE = rules.unlisted.clearanceCategories[0];
for (const p of products) {
  row(p.categoryId).old++;
  const want = expectedOf(p);
  if (want.byType) {
    row(p.categoryId).byTypeOut++;
    row(want.id).byTypeIn++;
  }
  const s = byVariant.get(p.id);
  if (!s) {
    if (excludedIds.has(p.id)) row(p.categoryId).services++;
    else unexplained.push(`Продукт ${p.id} „${p.name}“ липсва в каталога`);
    continue;
  }
  const actual = s.unlisted === "clearance" ? CLEARANCE : s.categoryId;
  if (actual !== want.id) {
    unexplained.push(`Продукт ${p.id} „${p.name}“: на стария сайт е в „${sourceById.get(want.id)?.name}“, тук е в „${tree.get(actual)?.name ?? actual}“`);
    continue;
  }
  if (s.unlisted === "accessory") row(actual).accessories++;
  else if (s.unlisted === "clearance") row(actual).clearance++;
  else row(actual).listed++;
}

// 3. менюто на новия сайт: всяка връзка към категория носи името ѝ от стария сайт
for (const panel of Object.values(menuPanels))
  for (const g of panel.groups)
    for (const l of g.links) {
      const url = new URL(l.href, "https://m2.local");
      const slug = url.searchParams.get("vid") ?? url.pathname.split("/").filter(Boolean).at(-1) ?? "";
      const c = tree.bySlugIn(slug);
      if (!c || url.pathname.startsWith("/uslugi")) continue;
      if (anyCategoryHref(c, tree) !== l.href) unexplained.push(`Менюто: „${l.label}“ сочи ${l.href}, а адресът на категорията е ${anyCategoryHref(c, tree)}`);
      if (norm(l.label) !== norm(c.name)) unexplained.push(`Менюто: „${l.label}“ не е името на категорията „${c.name}“`);
    }

// 4. таблицата
const hrefOf = (id: string) => {
  if (id === CLEARANCE) return "/kategorii/razprodazhba";
  const c = tree.get(id);
  return c ? anyCategoryHref(c, tree) : "";
};
const notes = (id: string, r: Row): string[] => {
  const out: string[] = [];
  if (r.byTypeOut) out.push(`−${r.byTypeOut}: изброени на стария сайт само тук, отиват в подкатегорията по полето „Тип“ (поискано от собственика)`);
  if (r.byTypeIn) out.push(`+${r.byTypeIn} от „Санитарен фаянс“ по полето „Тип“`);
  if (r.services) out.push(`−${r.services}: „КОНСУЛТАЦИЯ“ е услуга без снимка и цена, не продукт; старият адрес води към категорията`);
  if (r.accessories) out.push(`${r.accessories} аксесоара към облицовките не са в списъка на „Стени“ (одобрена разлика); стигат се от панела и от търсенето`);
  if (r.clearance) out.push(`показва се на /kategorii/razprodazhba; страницата на всеки продукт е под неговия вид`);
  return out;
};
const lines: string[] = [];
const fmtRow = (id: string, oldName: string, depth: number) => {
  const c = tree.get(id);
  const r = rows.get(id) ?? row(id);
  const newCount = r.listed + r.clearance;
  const empty = rules.emptyOldCategories.items.find((e) => e.id === id);
  const target = c ? `${c.name} · \`${hrefOf(id)}\`` : empty ? `— (води към \`${hrefOf(empty.parentId)}\`)` : "—";
  const explain = c ? notes(id, r) : ["на стария сайт няма нито един продукт; не се създава"];
  if (c && !r.old && !newCount && !tree.children(id).length) explain.push(`празна и на стария сайт; старият адрес води към \`${hrefOf(c.parentId ?? id)}\``);
  if (!c && !empty) explain.push("НЕОБЯСНЕНО");
  const diff = newCount - r.old;
  lines.push(`| ${"  ".repeat(depth)}${oldName} | ${target} | ${r.old} / ${newCount} | ${diff > 0 ? `+${diff}` : diff} | ${explain.join("; ") || "същото"} |`);
};
const depthOf = (id: string) => {
  let d = 0;
  for (let c = sourceById.get(id) ?? undefined; c?.parentId; c = sourceById.get(c.parentId)) d++;
  return d || (rules.emptyOldCategories.items.some((e) => e.id === id) ? 1 : 0);
};
for (const m of menu) fmtRow(m.id, m.name, depthOf(m.id));
for (const c of source) if (!menu.some((m) => m.id === c.id) && c.sectionId) {
  fmtRow(c.id, `${c.name.toLocaleUpperCase("bg")} *`, depthOf(c.id));
}

const totalOld = products.length;
const totalNew = [...rows.values()].reduce((a, r) => a + r.listed + r.clearance + r.accessories, 0);
const md = `# Категориите: старият сайт срещу новия

Генерирано от \`npx tsx scripts/check-category-tree.ts\` (решение № 88). Не се редактира на ръка.

- Еталонът е менюто „Продукти“ на m2-bg.com (\`data/old-site-menu.json\`, прочетено на 2026-12-12) и категорията на всеки продукт от изтеглянето.
- „Стари / нови“: продуктите, чиято категория на стария сайт е тази / продуктите в същата категория на новия сайт.
- Продукти: ${totalOld} на стария сайт, ${totalNew} на новия; ${excluded.length} са услуги „КОНСУЛТАЦИЯ“.
- **Необяснени разлики: ${unexplained.length}.**
- Одобрените разлики (DECISIONS.md № 88): няма „По помещение“; има „По вид обект“; „Стени“ показва само облицовки, аксесоарите към тях се стигат от панела; разделът „Навън“ събира „Декинг“ и „Изкуствена трева“.
- \\* Категорията има страница на стария сайт, но я няма в менюто му.

| Стара категория | Нова категория · адрес | Стари / нови | Разлика | Обяснение |
|---|---|---|---|---|
${lines.join("\n")}
${unexplained.length ? `\n## Необяснени разлики\n\n${unexplained.map((u) => `- ${u}`).join("\n")}\n` : ""}`;
writeFileSync(path.join(ROOT, "docs/CATEGORY-AUDIT.md"), md);
console.log(`Категории: ${categories.length}, в менюто на стария сайт: ${menu.length}, продукти: ${totalOld} → ${totalNew} (+${excluded.length} услуги)`);
console.log(`Необяснени разлики: ${unexplained.length}`);
for (const u of unexplained.slice(0, 30)) console.log(`  ${u}`);
process.exit(unexplained.length ? 1 : 0);
