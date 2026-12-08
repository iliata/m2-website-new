import type { SearchDoc, Series, Variant } from "./types";

const clean = (value: string) => value.trim().toUpperCase();
const compact = (value: string) => clean(value).replace(/[.\s/_-]/gu, "");
const modelFromName = (name: string) => /(?:^|\s)([A-Z]{0,5}\d[0-9A-Z]*(?:[.-][0-9A-Z]+)*)\s*$/iu.exec(name)?.[1];

/** Същото правило върху произволни редове: `rows` дава кода и името на всеки вариант в реда на каталога */
function exactIn<T>(rows: Iterable<{ code: string; name: string; ref: T }>, input: string): T | undefined {
  const query = clean(input);
  const condensed = compact(input);
  if (!/^[A-Z0-9.\s/_-]+$/u.test(query) || !/\d/u.test(query)) return;
  let normalized: { ref: T } | undefined;
  let ambiguous = false;
  for (const { code, name, ref } of rows) {
    if (clean(code) === query) return ref;
    if (condensed.length < 4) continue;
    const model = modelFromName(name);
    const modelMatch = !!model && compact(model).length >= 6 && compact(model) === condensed;
    if (compact(code) === condensed || modelMatch) {
      if (normalized) ambiguous = true;
      normalized = { ref };
    }
  }
  return ambiguous ? undefined : normalized?.ref;
}

export function exactProduct(all: Series[], input: string): { series: Series; variant: Variant } | undefined {
  return exactIn((function* () {
    for (const series of all) for (const variant of series.variants) yield { code: variant.code, name: variant.name, ref: { series, variant } };
  })(), input);
}

/** Точното търсене по код върху индекса за търсене: връща серията (slug) и варианта (id) */
export function exactDoc(docs: SearchDoc[], input: string): { slug: string; variantId: string } | undefined {
  return exactIn((function* () {
    for (const doc of docs) for (const [code, name, id] of doc.variants) yield { code, name, ref: { slug: doc.slug, variantId: id } };
  })(), input);
}
