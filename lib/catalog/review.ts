/**
 * Списък за ръчен преглед (решение 10): всичко несигурно → data/review/review.csv (за Excel).
 * Собственикът пише в колона „Отговор“: „да“ (потвърждава), „не“ (маха) или поправка с думите от
 * content/characteristics.ts. Попълненият файл се записва като data/review/answers.csv.
 */
import {
  characteristicNames,
  durabilityLabels,
  materialLabels,
  moistureLabels,
  plankKindLabels,
  roomLabels,
  toneLabels,
} from "@/content/characteristics";
import type { Characteristics, Fact, Series } from "./types";

export interface ReviewRow {
  key: string;
  series: string;
  variant: string;
  field: string;
  proposed: string;
  reason: string;
  answer: string;
}

type CharKey = keyof Characteristics;

const heatingLabels = { yes: "Подходящ за подово отопление", no: "Не е подходящ за подово отопление" } as const;

/** Стойност → човешки текст */
function label(key: CharKey | "tone", value: unknown): string {
  switch (key) {
    case "durability":
      return durabilityLabels[value as keyof typeof durabilityLabels];
    case "moisture":
      return moistureLabels[value as keyof typeof moistureLabels];
    case "plankKind":
      return plankKindLabels[value as keyof typeof plankKindLabels];
    case "material":
      return materialLabels[value as keyof typeof materialLabels];
    case "tone":
      return toneLabels[value as keyof typeof toneLabels];
    case "underfloorHeating":
      return value ? heatingLabels.yes : heatingLabels.no;
    case "rooms":
      return (value as (keyof typeof roomLabels)[]).map((r) => roomLabels[r]).join(", ");
    case "thicknessMm":
      return `${(value as number[]).join(" / ")} мм`;
  }
}

/** Човешки текст → стойност (за поправките); undefined ако текстът не е познат */
function parseLabel(key: CharKey | "tone", text: string): unknown {
  const t = text.trim().toLowerCase();
  const find = (labels: Record<string, string>) => Object.entries(labels).find(([, l]) => l.toLowerCase() === t)?.[0];
  switch (key) {
    case "durability":
      return find(durabilityLabels);
    case "moisture":
      return find(moistureLabels);
    case "plankKind":
      return find(plankKindLabels);
    case "material":
      return find(materialLabels);
    case "tone":
      return find(toneLabels);
    case "underfloorHeating":
      return t === heatingLabels.yes.toLowerCase() ? true : t === heatingLabels.no.toLowerCase() ? false : undefined;
    default:
      return undefined;
  }
}

export function reviewRows(series: Series[]): ReviewRow[] {
  const rows: ReviewRow[] = [];
  for (const s of series) {
    if (!s.groupingConfident) {
      rows.push({
        key: `${s.slug}#grouping`,
        series: s.name,
        variant: s.variants.map((v) => v.colorName ?? v.name).join(" | "),
        field: "Групиране в серия",
        proposed: `${s.variants.length} варианта в „${s.name}“`,
        reason: s.groupingNote ?? "",
        answer: "",
      });
    }
    for (const [key, fact] of Object.entries(s.characteristics) as [CharKey, Fact<unknown>][]) {
      if (!fact || fact.confident) continue;
      rows.push({
        key: `${s.slug}#${key}`,
        series: s.name,
        variant: "",
        field: characteristicNames[key],
        proposed: label(key, fact.value),
        reason: fact.note ?? "",
        answer: "",
      });
    }
    for (const v of s.variants) {
      if (v.tone && !v.tone.confident) {
        rows.push({
          key: `${v.id}#tone`,
          series: s.name,
          variant: v.colorName ?? v.name,
          field: characteristicNames.tone,
          proposed: label("tone", v.tone.value),
          reason: v.tone.note ?? "",
          answer: "",
        });
      }
    }
  }
  return rows;
}

const HEAD = ["Ключ", "Серия", "Вариант", "Поле", "Предложено", "Защо", "Отговор (да / не / поправка)"];
const cell = (x: string) => (/[;"\r\n]/.test(x) || /[„“]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x);

/** CSV за Excel на български: BOM, „;“, редове CRLF */
export function toCsv(rows: ReviewRow[]): string {
  const lines = [HEAD, ...rows.map((r) => [r.key, r.series, r.variant, r.field, r.proposed, r.reason, r.answer])];
  return "\uFEFF" + lines.map((l) => l.map(cell).join(";")).join("\r\n") + "\r\n";
}

/** Разбива един CSV ред с „;“ и кавички */
function splitLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ";") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export function parseAnswersCsv(text: string): { key: string; answer: string }[] {
  return text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map(splitLine)
    .map((c) => ({ key: c[0]?.trim() ?? "", answer: c[6]?.trim() ?? "" }))
    .filter((a) => a.key && a.answer);
}

/** Прилага отговорите; връща колко са приложени */
export function applyAnswers(series: Series[], answers: { key: string; answer: string }[]): number {
  const bySlug = new Map(series.map((s) => [s.slug, s]));
  const byVariant = new Map(series.flatMap((s) => s.variants.map((v) => [v.id, v] as const)));
  let applied = 0;
  for (const { key, answer } of answers) {
    const [id, field] = key.split("#");
    const a = answer.trim().toLowerCase();
    if (field === "grouping") {
      const s = bySlug.get(id);
      if (s && a === "да") {
        s.groupingConfident = true;
        applied++;
      }
      continue;
    }
    if (field === "tone") {
      const v = byVariant.get(id);
      if (!v?.tone) continue;
      if (a === "да") v.tone = { ...v.tone, confident: true, source: "review" };
      else if (a === "не") delete v.tone;
      else {
        const val = parseLabel("tone", answer);
        if (val === undefined) continue;
        v.tone = { value: val as never, source: "review", confident: true };
      }
      applied++;
      continue;
    }
    const s = bySlug.get(id);
    const k = field as CharKey;
    const fact = s?.characteristics[k] as Fact<unknown> | undefined;
    if (!s || !fact) continue;
    if (a === "да") s.characteristics[k] = { ...fact, confident: true, source: "review" } as never;
    else if (a === "не") delete s.characteristics[k];
    else {
      const val = parseLabel(k, answer);
      if (val === undefined) continue;
      s.characteristics[k] = { value: val, source: "review", confident: true } as never;
    }
    applied++;
  }
  return applied;
}

/* ───────── решенията без ръчен преглед (указание на собственика 2026-12-04) ───────── */

export type ReviewSource = "авто" | "по име" | "по снимка" | "не знаем";

/** Всички колони на review.csv / answers.csv (в answers.csv има и „Източник“) */
export function parseReviewCsv(text: string): (ReviewRow & { source?: string })[] {
  return text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map(splitLine)
    .map((c) => {
      const row: ReviewRow & { source?: string } = { key: c[0] ?? "", series: c[1] ?? "", variant: c[2] ?? "", field: c[3] ?? "", proposed: c[4] ?? "", reason: c[5] ?? "", answer: c[6] ?? "" };
      if (c[7]) row.source = c[7];
      return row;
    })
    .filter((r) => r.key);
}

/** answers.csv: колоните на review.csv + „Източник“ (авто / по име / по снимка / не знаем), за да може да се върне */
export function answersCsv(rows: (ReviewRow & { source: string })[]): string {
  const lines = [[...HEAD, "Източник"], ...rows.map((r) => [r.key, r.series, r.variant, r.field, r.proposed, r.reason, r.answer, r.source])];
  return "\uFEFF" + lines.map((l) => l.map(cell).join(";")).join("\r\n") + "\r\n";
}
