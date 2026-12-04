/**
 * Четене и писане на файловете за прегледа (преглед В9). Само на компютъра: на живия сайт нищо от това не работи.
 */
import "server-only";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseAnswersCsv, parseReviewCsv, upsertAnswer, type ReviewRow } from "@/lib/catalog/review";

export const LOCAL_ONLY = process.env.NODE_ENV !== "production";

const DIR = path.join(process.cwd(), "data/review");
const REVIEW = path.join(DIR, "review.csv");
const ANSWERS = path.join(DIR, "answers.csv");

const read = async (f: string) => (existsSync(f) ? readFile(f, "utf8") : null);

export async function reviewData(): Promise<{ rows: ReviewRow[]; answers: Map<string, string> }> {
  const [review, answers] = await Promise.all([read(REVIEW), read(ANSWERS)]);
  return {
    rows: review ? parseReviewCsv(review) : [],
    answers: new Map(answers ? parseAnswersCsv(answers).map((a) => [a.key, a.answer]) : []),
  };
}

export async function saveAnswer(key: string, answer: string): Promise<boolean> {
  const review = await read(REVIEW);
  const row = review ? parseReviewCsv(review).find((r) => r.key === key) : undefined;
  if (!row) return false;
  await writeFile(ANSWERS, upsertAnswer(await read(ANSWERS), row, answer), "utf8");
  return true;
}
