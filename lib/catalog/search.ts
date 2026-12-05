/**
 * Търсенето в целия каталог (/tarsene, преглед К1). Чисти функции: данните идват през CatalogSource.
 *
 * Търси по име на серията, марка, колекция, име и код на варианта (вкл. цвета) и по името на категорията
 * („ламинат“, „врата“). Всяка дума трябва да се намери някъде. Българските окончания се прощават
 * („врати“ → „Врата“, „ламинати“ → „Ламинат“). Подреждане: точен код → къде е намерено → „Препоръчани“.
 */
import { rooms, roomThe } from "@/content/rooms";
import { roomsOf } from "./rooms";
import { sections, type SectionId } from "@/config/sections";
import { recommendedRank } from "./query";
import type { Series } from "./types";

export interface SearchHit {
  series: Series;
  score: number;
}

/** Малки букви, без ударения (Kährs → kahrs), един интервал */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Думата и съкратените ѝ форми (окончанията) с теглото им */
function forms(word: string): [string, number][] {
  const out: [string, number][] = [[word, 1]];
  if (word.length >= 5) out.push([word.slice(0, -1), 0.8]);
  if (word.length >= 6) out.push([word.slice(0, -2), 0.7]);
  return out;
}

/** Колко тежи намерената дума според полето */
const WEIGHT = { code: 12, name: 10, brand: 8, collection: 8, variant: 4, category: 3, everyday: 2 } as const;
const smallWords = new Set(["за", "на", "от", "със", "подходящ", "подходяща", "подходящи"]);
const everydayTones = {
  white: "бял бяла бяло бели",
  light: "светъл светла светло светли",
  natural: "естествен цвят",
  grey: "сив сива сиво сиви",
  dark: "тъмен тъмна тъмно тъмни",
};

function everydayWords(series: Series) {
  const values = roomsOf(series).map((id) => rooms.find((room) => room.id === id)?.label + " " + roomThe[id]);
  const facts = series.characteristics;
  const material = facts.material?.confident ? facts.material.value : undefined;
  if (series.sectionId === "floors") values.push("под подове настилка");
  if (series.sectionId === "doors") values.push("врата врати");
  if (series.sectionId === "walls") values.push("стена стени");
  if (series.sectionId === "bath") values.push("баня банята");
  if (material === "parquet") values.push("дървен дървена дърво");
  if (facts.underfloorHeating?.confident && facts.underfloorHeating.value) values.push("подово отопление");
  if (facts.moisture?.confident && facts.moisture.value === "bathroom") values.push("водоустойчив водоустойчива");
  for (const variant of series.variants) {
    if (variant.tone?.confident) values.push(everydayTones[variant.tone.value]);
  }
  return normalize(values.join(" "));
}

export function searchSeries(all: Series[], query: string, categoryNames: (s: Series) => string[]): SearchHit[] {
  const q = normalize(query);
  const words = q.split(" ").filter((w) => w.length >= 2 && !smallWords.has(w));
  if (!words.length) return [];

  const hits: SearchHit[] = [];
  for (const s of all) {
    const fields: [keyof typeof WEIGHT, string][] = [
      ["name", normalize(s.name)],
      ["brand", normalize(s.brand ?? "")],
      ["collection", normalize(s.collection ?? "")],
      ["code", normalize(s.variants.map((v) => v.code).join(" "))],
      ["variant", normalize(s.variants.map((v) => `${v.name} ${v.colorName ?? ""}`).join(" "))],
      ["category", normalize(categoryNames(s).join(" "))],
      ["everyday", everydayWords(s)],
    ];
    let score = 0;
    let all_ = true;
    for (const w of words) {
      let best = 0;
      for (const [form, k] of forms(w))
        for (const [field, text] of fields) if (text.includes(form)) best = Math.max(best, WEIGHT[field] * k);
      if (!best) {
        all_ = false;
        break;
      }
      score += best;
    }
    if (!all_) continue;
    // точният код (цялото търсене) → най-отгоре
    if (s.variants.some((v) => normalize(v.code) === q)) score += 1000;
    hits.push({ series: s, score });
  }

  return hits.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    const ra = recommendedRank(a.series);
    const rb = recommendedRank(b.series);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return a.series.name.localeCompare(b.series.name, "bg");
  });
}

/** Резултатите по раздели, в реда на менюто; редът вътре се пази */
export function groupBySection(hits: SearchHit[]): { sectionId: SectionId; hits: SearchHit[] }[] {
  return sections
    .map((sec) => ({ sectionId: sec.id, hits: hits.filter((h) => h.series.sectionId === sec.id) }))
    .filter((g) => g.hits.length > 0);
}
