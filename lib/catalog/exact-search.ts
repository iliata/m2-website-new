import type { Series, Variant } from "./types";

const clean = (value: string) => value.trim().toUpperCase();
const compact = (value: string) => clean(value).replace(/[.\s/_-]/gu, "");
const modelFromName = (name: string) => /(?:^|\s)([A-Z]{0,5}\d[0-9A-Z]*(?:[.-][0-9A-Z]+)*)\s*$/iu.exec(name)?.[1];

export function exactProduct(all: Series[], input: string): { series: Series; variant: Variant } | undefined {
  const query = clean(input);
  const condensed = compact(input);
  if (!/^[A-Z0-9.\s/_-]+$/u.test(query) || !/\d/u.test(query)) return;
  let normalized: { series: Series; variant: Variant } | undefined;
  let ambiguous = false;
  for (const series of all) {
    for (const variant of series.variants) {
      if (clean(variant.code) === query) return { series, variant };
      if (condensed.length < 4) continue;
      const model = modelFromName(variant.name);
      const modelMatch = !!model && compact(model).length >= 6 && compact(model) === condensed;
      if (compact(variant.code) === condensed || modelMatch) {
        if (normalized) ambiguous = true;
        normalized = { series, variant };
      }
    }
  }
  return ambiguous ? undefined : normalized;
}
