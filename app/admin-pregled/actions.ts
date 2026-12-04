"use server";

import { redirect } from "next/navigation";
import { correctionOptions } from "@/lib/catalog/review";
import { LOCAL_ONLY, saveAnswer } from "./data";

/** Записва отговора и отива на следващото предложение. На живия сайт не прави нищо. */
export async function answer(form: FormData) {
  if (!LOCAL_ONLY) return;
  const key = String(form.get("key") ?? "");
  const value = String(form.get("answer") ?? "").trim();
  const next = Number(form.get("next")) || 1;
  // само думите, които build-catalog разбира
  const allowed = ["да", "не", ...correctionOptions(key)];
  if (key && allowed.includes(value)) await saveAnswer(key, value);
  redirect(`/admin-pregled?n=${next}`);
}
