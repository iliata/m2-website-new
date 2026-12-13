"use server";
/**
 * Действията на „Каталог → Конфигуратор на врати“: качване на данни като чернова, публикуване, отказ и връщане на
 * вградения набор. Всяко минава през `checkStaff` (само собственикът) и се записва в журнала с бройки, без цени.
 * Качените данни минават същата проверка като вградените (`validateDataset`): невалиден файл не променя нищо.
 */
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { doorAdminText as t } from "@/content/admin-doors";
import { checkStaff, type StaffContext } from "@/lib/admin/guard";
import { dropDoorDraft, dropPublishedDoorData, publishDoorDraft, readPublishedDoorData, saveDoorDraft, saveLastDoorUpload } from "./admin-store";
import { validateDataset } from "./dataset";
import { datasetFromSheets, fromCsv, sheetNames, type SheetName, type Sheets } from "./import";
import { datasetReport } from "./report";
import type { DoorDataset } from "./types";

const PAGE = "/admin/katalog/vrati";
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ERRORS = 40;

async function owner(where: string): Promise<StaffContext> {
  const c = await checkStaff("doors.manage", where);
  if (c.ok) return c.ctx;
  if (c.reason === "disabled") notFound();
  if (c.reason === "anonymous") redirect("/admin/vhod");
  redirect(PAGE);
}

const counts = (ds: DoorDataset) => {
  const r = datasetReport(ds);
  return { dataset: r.id, collections: r.collections.length, models: r.models, options: r.options, rules: r.rules, priceRows: ds.prices.length };
};

async function log(ctx: StaffContext, action: "update" | "delete", entityId: string, after: Record<string, unknown> | null) {
  await ctx.store.audit.record({ actorKind: "staff", actorId: ctx.user.id, action, entity: "door_data", entityId, before: null, after, meta: null });
}

/** Сглобява набора от качените файлове; връща него или списък с грешки на човешки език */
async function readUpload(files: File[]): Promise<{ raw: unknown } | { errors: string[] }> {
  if (!files.length) return { errors: [t.errors.none] };
  const errors: string[] = [];
  const kindOf = (f: File) => (/\.json$/i.test(f.name) ? "json" : /\.csv$/i.test(f.name) ? "csv" : null);
  for (const f of files) {
    if (f.size > MAX_BYTES) errors.push(t.errors.tooBig(f.name));
    if (!kindOf(f)) errors.push(t.errors.kind(f.name));
  }
  if (errors.length) return { errors };
  const jsons = files.filter((f) => kindOf(f) === "json");
  if (jsons.length && files.length > 1) return { errors: [t.errors.mixed] };
  if (jsons.length) {
    try {
      return { raw: JSON.parse((await jsons[0].text()).replace(/^﻿/, "")) };
    } catch {
      return { errors: [t.errors.json(jsons[0].name)] };
    }
  }
  const sheets: Partial<Sheets> = {};
  for (const f of files) {
    const name = f.name.replace(/\.csv$/i, "").toLowerCase();
    const sheet = sheetNames.find((s) => s === name);
    if (!sheet) errors.push(t.errors.sheet(f.name));
    else sheets[sheet] = fromCsv(await f.text());
  }
  const absent = sheetNames.filter((s: SheetName) => !sheets[s]);
  if (absent.length) errors.push(t.errors.missingSheets(absent.join(", ")));
  if (errors.length) return { errors };
  try {
    return { raw: datasetFromSheets(sheets as Sheets) };
  } catch (e) {
    return { errors: [e instanceof Error ? e.message : String(e)] };
  }
}

export async function uploadDoorData(form: FormData): Promise<void> {
  const ctx = await owner(`${PAGE}#upload`);
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const names = files.map((f) => f.name.slice(0, 80));
  const at = new Date().toISOString();
  const read = await readUpload(files);
  const checked = "raw" in read ? validateDataset(read.raw) : { ok: false as const, errors: read.errors };
  if (!checked.ok) {
    await saveLastDoorUpload({ at, ok: false, files: names, errors: checked.errors.slice(0, MAX_ERRORS).concat(checked.errors.length > MAX_ERRORS ? [t.result.more(checked.errors.length - MAX_ERRORS)] : []) });
  } else {
    await saveDoorDraft({ meta: { at, by: ctx.user.id, files: names }, dataset: checked.dataset });
    await saveLastDoorUpload({ at, ok: true, files: names, errors: [] });
    await log(ctx, "update", "draft", counts(checked.dataset));
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}#rezultat`);
}

export async function publishDoorData(): Promise<void> {
  const ctx = await owner(`${PAGE}#publish`);
  const published = await publishDoorDraft();
  if (published) await log(ctx, "update", "published", counts(published.dataset));
  revalidatePath("/", "layout");
  redirect(PAGE);
}

export async function discardDoorDraft(): Promise<void> {
  const ctx = await owner(`${PAGE}#discard`);
  await dropDoorDraft();
  await log(ctx, "delete", "draft", null);
  revalidatePath(PAGE);
  redirect(PAGE);
}

export async function revertDoorData(): Promise<void> {
  const ctx = await owner(`${PAGE}#revert`);
  if (await readPublishedDoorData()) {
    await dropPublishedDoorData();
    await log(ctx, "delete", "published", null);
  }
  revalidatePath("/", "layout");
  redirect(PAGE);
}
