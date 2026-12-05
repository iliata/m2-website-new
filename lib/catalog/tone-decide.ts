/**
 * Решение за несигурните тонове от списъка за преглед (без ръчен преглед, указание на собственика 2026-12-04):
 *  снимката печели, името — само при неясна снимка (виж decideTone).
 */
import type { Tone } from "./types";

/** Думите за цвят, които броим за изрични (цели думи, малки букви). Ash, Cream, Beige и т.н. не са тон. */
const WORDS: Record<Tone, string[]> = {
  white: ["white", "bianco", "bianca", "blanc", "blanche", "blanco", "weiss", "weiß", "wit", "бял", "бяла", "бяло", "бели"],
  light: ["light", "chiaro", "chiara", "hell", "clair", "claro", "светъл", "светла", "светло", "светли"],
  natural: ["natural", "nature", "natur", "naturale", "naturel", "естествен", "естествена", "естествено", "натурал"],
  grey: ["grey", "gray", "grigio", "grigia", "gris", "grau", "сив", "сива", "сиво", "сиви"],
  dark: ["dark", "scuro", "scura", "dunkel", "foncé", "oscuro", "black", "nero", "nera", "noir", "schwarz", "тъмен", "тъмна", "тъмно", "тъмни", "черен", "черна", "черно"],
};

/** Други цветове: до тях „natural“ е описание („Natural Cream“), не тон */
const OTHER_COLOURS = ["cream", "creme", "crema", "beige", "ivory", "avorio", "sand", "sabbia", "brown", "marrone", "honey", "caramel", "кремав", "бежов"];

/** Цветът, изрично казан в името; null, ако няма или ако са казани два различни тона („Light Grey“) */
export function nameTone(text: string): Tone | null {
  const words = new Set(text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean));
  const other = OTHER_COLOURS.some((w) => words.has(w));
  const found = (Object.keys(WORDS) as Tone[]).filter((t) => WORDS[t].some((w) => words.has(w)) && !(t === "natural" && other));
  return found.length === 1 ? found[0] : null;
}

/** Тонът от измерването в бележката: „… (измерено: natural — L 63.4 · C 26.3 …)“ */
export function measuredTone(note: string): Tone | null {
  const m = note.match(/измерено: (white|light|natural|grey|dark)\b/);
  return m ? (m[1] as Tone) : null;
}

export type ToneSource = "auto" | "name" | "photo";

/** Граници на инструмента за измерване (scripts/tones.ts): над тях снимката е стая, не близък план */
const MAX_SPREAD = 48;
const MAX_CELL_RANGE = 10;
/** Цветове извън петте тона — AI ги е видял, значи тонът е само приблизителен */
const OFF_HUE = /зелен|зелена|зелено|синь|син |синкав|синя|синьо|розов|червен|тюркоаз|лилав|виолет|оранжев|жълт|петрол|бордо|мента|шарен|цветен|цветна|флорал/;
/** AI се колебае */
const HEDGED = /между|смесен|смесена|сцена|зона|или /;
/** Мед / злато: между „светъл“ и „естествен“ */
const WARM = /мед|меден|медов|злат|кехлибар|карамел/;

/**
 * Стига ли съгласието на AI и измерването (затегнато след самопроверката 2026-12-04: 8 от 50 грешни):
 * само близък план, без цвят извън тоновете, без колебание на AI и без „мед“ при „светъл“.
 */
export function trustworthy(note: string, ai: Tone): boolean {
  const spread = Number(note.match(/разсейване (\d+(?:\.\d+)?)/)?.[1] ?? Infinity);
  const cells = Number(note.match(/квадрати (\d+(?:\.\d+)?)/)?.[1] ?? 0);
  if (spread > MAX_SPREAD || cells >= MAX_CELL_RANGE) return false;
  if (note.includes("цвят извън тоновете")) return false;
  const aiText = (note.split("(измерено")[0] ?? "").toLowerCase() + " ";
  if (OFF_HUE.test(aiText) || HEDGED.test(aiText)) return false;
  if (ai === "light" && WARM.test(aiText)) return false;
  return true;
}

/** AI е видял цвят извън петте тона (зелен мокет, многоцветна настилка) */
export function offHue(note: string): boolean {
  return OFF_HUE.test((note.split("(измерено")[0] ?? "").toLowerCase() + " ");
}

/**
 * Правило на собственика (2026-12-05): **печели това, което се вижда на снимката; името — само ако снимката е неясна.**
 *  1. AI и измерването са съгласни при близък план без колебание и без цвят извън тоновете → „авто“ (снимката е ясна).
 *  2. Погледът на Claude Code към снимката (photo: тон) → „по снимка“.
 *  3. Снимката е погледната и е неясна (photo: null) → името, ако изрично казва цвета → „по име“.
 *     „Natural/Nature“ при зелено, синьо и т.н. е име на колекция, не цвят → не печели.
 *  4. Снимката не е погледната (photo: undefined) → { tone: null, source: "photo" }: трябва поглед.
 */
export function decideTone(x: {
  ai: Tone;
  measured: Tone | null;
  name: Tone | null;
  trusted?: boolean;
  offHue?: boolean;
  photo?: Tone | null;
}): { tone: Tone | null; source: ToneSource } {
  if (x.measured && x.ai === x.measured && x.trusted !== false && !x.offHue) return { tone: x.ai, source: "auto" };
  if (x.photo) return { tone: x.photo, source: "photo" };
  if (x.photo === null && x.name && !(x.name === "natural" && x.offHue)) return { tone: x.name, source: "name" };
  return { tone: null, source: "photo" };
}
