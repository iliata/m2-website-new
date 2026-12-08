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
import type { SearchDoc, Series } from "./types";

export interface SearchHit {
  series: Series;
  score: number;
}

/** Намерен ред от индекса за търсене: серията се зарежда по `doc.slug` само ако ще се покаже */
export interface SearchDocHit {
  doc: SearchDoc;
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

/** полетата на SearchDoc.fields, в същия ред */
const FIELDS = ["name", "brand", "collection", "code", "variant", "category", "everyday"] as const satisfies readonly (keyof typeof WEIGHT)[];

/** Редът на серията в индекса за търсене; `order` е мястото ѝ в каталога */
export function searchDoc(s: Series, categoryNames: string[], order: number): SearchDoc {
  return {
    slug: s.slug,
    sectionId: s.sectionId,
    name: s.name,
    fields: [
      normalize(s.name),
      normalize(s.brand ?? ""),
      normalize(s.collection ?? ""),
      normalize(s.variants.map((v) => v.code).join(" ")),
      normalize(s.variants.map((v) => `${v.name} ${v.colorName ?? ""}`).join(" ")),
      normalize(categoryNames.join(" ")),
      everydayWords(s),
    ],
    variants: s.variants.map((v) => [v.code, v.name, v.id]),
    rank: recommendedRank(s),
    order,
  };
}

/** Търсене в готовите редове (каталогът не се чете целият: само индексът, после показаните серии) */
export function searchDocs(docs: SearchDoc[], query: string): SearchDocHit[] {
  const q = normalize(query);
  const words = q.split(" ").filter((w) => w.length >= 2 && !smallWords.has(w));
  if (!words.length) return [];

  const hits: SearchDocHit[] = [];
  for (const doc of docs) {
    let score = 0;
    let all_ = true;
    for (const w of words) {
      let best = 0;
      for (const [form, k] of forms(w))
        for (let f = 0; f < FIELDS.length; f++) if (doc.fields[f].includes(form)) best = Math.max(best, WEIGHT[FIELDS[f]] * k);
      if (!best) {
        all_ = false;
        break;
      }
      score += best;
    }
    if (!all_) continue;
    // точният код (цялото търсене) → най-отгоре
    if (doc.variants.some(([code]) => normalize(code) === q)) score += 1000;
    hits.push({ doc, score });
  }

  return hits.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    const ra = a.doc.rank;
    const rb = b.doc.rank;
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return a.doc.name.localeCompare(b.doc.name, "bg") || a.doc.order - b.doc.order;
  });
}

export function searchSeries(all: Series[], query: string, categoryNames: (s: Series) => string[]): SearchHit[] {
  const bySlug = new Map(all.map((s) => [s.slug, s]));
  return searchDocs(all.map((s, order) => searchDoc(s, categoryNames(s), order)), query).map(({ doc, score }) => ({ series: bySlug.get(doc.slug)!, score }));
}

/** Резултатите по раздели, в реда на менюто; редът вътре се пази */
export function groupBySection<H extends SearchHit | SearchDocHit>(hits: H[]): { sectionId: SectionId; hits: H[] }[] {
  const sectionOf = (h: H) => ("doc" in h ? h.doc.sectionId : h.series.sectionId);
  return sections
    .map((sec) => ({ sectionId: sec.id, hits: hits.filter((h) => sectionOf(h) === sec.id) }))
    .filter((g) => g.hits.length > 0);
}
