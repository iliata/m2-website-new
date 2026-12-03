/**
 * Прилага резултатите от AI обогатяването (решение 8: направено в Claude Code, не през API) към сериите.
 * Правила: таблицата печели; стойност без цитат от описанието не се приема; несигурното отива за преглед.
 */
import { RICH_SECTIONS } from "./group";
import type { Characteristics, Durability, Fact, Moisture, PlankKind, Series, Tone } from "./types";

/** Една стойност, извлечена от описанието: `quote` е точният откъс, който я доказва */
export interface AiFact<T> {
  value: T;
  confident: boolean;
  quote: string;
}

export interface SeriesFacts {
  /** Вариантите, които AI е видял (за проверка) */
  variantIds?: string[];
  facts: {
    underfloorHeating?: AiFact<boolean>;
    moisture?: AiFact<Moisture>;
    durability?: AiFact<Durability>;
    plankKind?: AiFact<PlankKind>;
  };
}

/** data/enrichment/series-facts.json: slug на серията → факти */
export type SeriesFactsFile = Record<string, SeriesFacts>;
/** data/enrichment/tones.json: id на варианта → тон по снимката */
export type TonesFile = Record<string, { tone: Tone; confident: boolean; note?: string }>;

type Key = keyof SeriesFacts["facts"];

function merge<T>(existing: Fact<T> | undefined, ai: AiFact<T> | undefined): Fact<T> | undefined {
  if (!ai || !ai.quote?.trim()) return existing;
  if (!existing) return { value: ai.value, source: "text", confident: ai.confident, note: ai.quote.trim() };
  if (JSON.stringify(existing.value) === JSON.stringify(ai.value)) return existing;
  // несъгласие: пазим стойността от таблицата, но за преглед, с цитата от описанието
  const note = [existing.note, `описанието казва: „${ai.quote.trim()}“`].filter(Boolean).join(" · ");
  return { ...existing, confident: false, note };
}

export function applyEnrichment(series: Series[], facts: SeriesFactsFile, tones: TonesFile): void {
  for (const s of series) {
    if (!RICH_SECTIONS.includes(s.sectionId)) continue;
    const f = facts[s.slug]?.facts;
    if (f) {
      const c = s.characteristics as Record<Key, Fact<unknown> | undefined>;
      for (const key of Object.keys(f) as Key[]) {
        const merged = merge(c[key], f[key] as AiFact<unknown> | undefined);
        if (merged) (s.characteristics as Characteristics)[key] = merged as never;
      }
    }
    for (const v of s.variants) {
      const t = tones[v.id];
      if (t) v.tone = { value: t.tone, source: "photo", confident: t.confident, ...(t.note ? { note: t.note } : {}) };
    }
  }
}
