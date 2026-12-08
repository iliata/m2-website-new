/**
 * Подборки за началната страница (преглед В5). Само това, което данните казват:
 * „ново“ няма в изтеглените данни, затова блокът показва истинските промоции (isPromo + стара цена).
 */
import { cardVariant, recommendedRank } from "./query";
import type { Series, Variant } from "./types";

export interface Pick {
  series: Series;
  variant: Variant;
}

const isShownPromo = (v: Variant) => v.isPromo && !!v.price && !!v.oldPrice && v.images.length > 0;

/**
 * Избраните от панела серии за началната (по адрес на серия), в избрания ред. Серия, която я няма в каталога или
 * е скрита, отпада; панелът показва сигнал за нея (lib/admin/content/signals.ts).
 */
export function featuredPicks(all: Series[], slugs: readonly string[]): Pick[] {
  if (!slugs.length) return [];
  const bySlug = new Map(all.map((s) => [s.slug, s]));
  return slugs.flatMap((slug) => {
    const series = bySlug.get(slug);
    return series ? [{ series, variant: cardVariant(series) }] : [];
  });
}

/** До `n` серии на промоция — първо по една от марка, после допълва; по „Препоръчани“, после по отстъпка */
export function promoPicks(all: Series[], n: number): Pick[] {
  const pool: (Pick & { off: number })[] = [];
  for (const series of all) {
    const variant = series.variants.find(isShownPromo);
    if (!variant) continue;
    pool.push({ series, variant, off: 1 - variant.price!.amount / variant.oldPrice!.amount });
  }
  pool.sort((a, b) => {
    const ra = recommendedRank(a.series);
    const rb = recommendedRank(b.series);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return b.off - a.off || a.series.name.localeCompare(b.series.name, "bg");
  });
  const out: Pick[] = [];
  const brands = new Set<string>();
  for (const p of pool) {
    if (out.length >= n) break;
    const brand = p.series.brand ?? p.series.id;
    if (brands.has(brand)) continue;
    brands.add(brand);
    out.push({ series: p.series, variant: p.variant });
  }
  for (const p of pool) {
    if (out.length >= n) break;
    if (!out.some((x) => x.series.id === p.series.id)) out.push({ series: p.series, variant: p.variant });
  }
  return out;
}
