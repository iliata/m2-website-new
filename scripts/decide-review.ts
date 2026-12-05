/**
 * Решава списъка за преглед без ръчен преглед (указание на собственика 2026-12-04) → data/review/answers.csv.
 *
 *   npm run review:decide      (после npm run catalog)
 *
 * Цвят (тон): lib/catalog/tone-decide.ts — AI + измерване + име („авто“ / „по име“); при разминаване без
 * цвят в името — погледът на Claude Code към снимката от data/review/tone-photo.json („по снимка“);
 * неясното → „не знаем“. Всичко друго (влага, издръжливост, отопление, групиране) → „не знаем“:
 * не се познава от снимка. „не знаем“ не пипа данните — стойността остава несигурна и не се показва.
 *
 * Връщане назад: изтрийте реда (или целия answers.csv) и пуснете npm run catalog.
 * Вече приложените отговори остават в answers.csv, макар да са излезли от review.csv.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toneLabels } from "../content/characteristics";
import { answersCsv, parseReviewCsv, type ReviewRow, type ReviewSource } from "../lib/catalog/review";
import { decideTone, measuredTone, nameTone, offHue, trustworthy } from "../lib/catalog/tone-decide";
import type { Tone } from "../lib/catalog/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const REVIEW = path.join(ROOT, "data/review/review.csv");
const ANSWERS = path.join(ROOT, "data/review/answers.csv");
const PHOTO = path.join(ROOT, "data/review/tone-photo.json");

type Row = ReviewRow & { source: ReviewSource };
const byLabel = Object.fromEntries(Object.entries(toneLabels).map(([k, v]) => [v, k as Tone]));
/** Погледът към снимката: вариант → тон или null („не е ясно“) */
const photo: Record<string, { tone: Tone | null; note?: string }> = existsSync(PHOTO) ? JSON.parse(readFileSync(PHOTO, "utf8")) : {};

const rows = parseReviewCsv(readFileSync(REVIEW, "utf8"));
const previous = existsSync(ANSWERS) ? parseReviewCsv(readFileSync(ANSWERS, "utf8")) : [];
const out = new Map<string, Row>(previous.map((r) => [r.key, { ...r, source: (r.source ?? "") as ReviewSource }]));

const unknown = (r: ReviewRow): Row => ({ ...r, answer: "не знаем", source: "не знаем" });
const toneAnswer = (r: ReviewRow, ai: Tone, tone: Tone, source: ReviewSource): Row => ({
  ...r,
  answer: tone === ai ? "да" : toneLabels[tone],
  source,
});

for (const r of rows) {
  const [id, field] = r.key.split("#");
  if (field !== "tone") {
    out.set(r.key, unknown(r));
    continue;
  }
  const ai = byLabel[r.proposed];
  if (!ai) {
    out.set(r.key, unknown(r));
    continue;
  }
  const d = decideTone({ ai, measured: measuredTone(r.reason), name: nameTone(r.variant), trusted: trustworthy(r.reason, ai), offHue: offHue(r.reason) });
  if (d.tone) out.set(r.key, toneAnswer(r, ai, d.tone, d.source === "name" ? "по име" : "авто"));
  else {
    const p = photo[id];
    out.set(r.key, p?.tone ? toneAnswer(r, ai, p.tone, "по снимка") : unknown(r));
  }
}

const all = [...out.values()];
writeFileSync(ANSWERS, answersCsv(all), "utf8");
const count: Record<string, number> = {};
for (const r of all) count[r.source] = (count[r.source] ?? 0) + 1;
console.log(`answers.csv: ${all.length} реда`, count);
