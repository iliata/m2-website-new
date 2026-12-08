/**
 * Адресът на публичната страница за код на продукт (за картата на запитването). Само през каталога на сайта
 * (правило 9): каквото посетителят вижда. Цената не се чете. Скрит или липсващ продукт няма адрес.
 */
import "server-only";
import { catalog } from "@/lib/catalog";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";

interface Index {
  at: number;
  hrefByCode: Map<string, string>;
}
let index: Promise<Index> | undefined;
const TTL_MS = 5 * 60_000;

async function build(): Promise<Index> {
  const [series, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
  const tree = new CategoryTree(categories);
  const hrefByCode = new Map<string, string>();
  for (const s of series) for (const v of s.variants) if (v.code && !hrefByCode.has(v.code)) hrefByCode.set(v.code, seriesHref(s, tree, v));
  return { at: Date.now(), hrefByCode };
}

/** Връща функция „код → адрес или null“ */
export async function publicProductLinks(): Promise<(code: string | null) => string | null> {
  let current = await (index ??= build());
  if (Date.now() - current.at > TTL_MS) current = await (index = build());
  return (code) => (code ? current.hrefByCode.get(code) ?? null : null);
}
