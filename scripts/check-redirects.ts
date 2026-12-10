/**
 * Проверка на пренасочванията от стария сайт (data/redirects.json) без мрежа:
 * всяка цел трябва да е страница на новия сайт с отговор 200 (lib/content/routes.ts), а не друго пренасочване
 * (едно пренасочване, без вериги). Целите с ?vid= трябва да сочат подкатегория на същата категория.
 * Серия, скрита в панела, не е грешка: старият адрес /bg/item/… води към категорията ѝ (proxy.ts); тя се брои отделно.
 *
 *   npx tsx --conditions=react-server scripts/check-redirects.ts
 *
 * Изход: брой проверени, брой грешки и първите 20 грешки. Код 1 при грешка.
 */
import "./env-d";
import { readFileSync } from "node:fs";
import path from "node:path";
import { catalog, sourceCatalog } from "../lib/catalog";
import { CategoryTree } from "../lib/catalog/routes";
import { createRouteResolver } from "../lib/content/routes";

type Redirect = { from: string; to: string };

async function main() {
  const redirects: Redirect[] = JSON.parse(readFileSync(path.join(process.cwd(), "data/redirects.json"), "utf8"));
  const resolver = await createRouteResolver();
  const tree = new CategoryTree(await catalog.categories());
  const allSeries = new Set((await sourceCatalog.listSeries()).map((s) => s.slug));
  const hidden: string[] = [];
  const sources = new Set(redirects.filter((r) => !r.from.includes(":")).map((r) => r.from));
  const problems: string[] = [];
  for (const r of redirects) {
    const url = new URL(r.to, "https://m2.local");
    if (sources.has(url.pathname)) {
      problems.push(`верига: ${r.from} → ${r.to}`);
      continue;
    }
    const answer = resolver.resolve(r.to);
    const parts = url.pathname.split("/").filter(Boolean);
    if (answer.status === 404 && parts.length === 3 && allSeries.has(parts[2])) {
      hidden.push(`${r.from} → ${r.to}`);
      continue;
    }
    if (answer.status !== 200) {
      problems.push(`${answer.status === 308 ? "второ пренасочване" : "няма страница"}: ${r.from} → ${r.to}`);
      continue;
    }
    const vid = url.searchParams.get("vid");
    if (vid) {
      const root = tree.bySlugIn(parts[1] ?? "");
      const sub = tree.bySlugIn(vid);
      if (!root || !sub || sub.id === root.id || tree.root(sub.id)?.id !== root.id) problems.push(`няма такъв филтър: ${r.from} → ${r.to}`);
    }
  }
  console.log(`Пренасочвания: ${redirects.length}, проблеми: ${problems.length}, към серии, скрити в панела: ${hidden.length}`);
  if (hidden.length) console.log(hidden.slice(0, 5).map((h) => `  скрита (води към категорията): ${h}`).join("\n"));
  if (problems.length) {
    console.log(problems.slice(0, 20).join("\n"));
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
