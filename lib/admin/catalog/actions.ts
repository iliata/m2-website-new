"use server";
/**
 * Сървърните действия на раздел „Каталог“ и „Визуализатор“. Както при запитванията: всяко минава през `checkStaff`
 * (правата на сървъра), после през правилата (fields.ts, promo-rules.ts, rows.ts) и чак тогава през хранилището,
 * което пише и журнала. Никое действие не може да смени поле от източника на продуктите.
 */
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { catalogAdminText as t } from "@/content/admin-catalog";
import { catalog, sourceCatalog } from "@/lib/catalog";
import { invalidateAgentCatalogIndex } from "@/lib/catalog/agent-index-cache";
import { money } from "@/lib/catalog/query";
import { sofiaToday } from "@/lib/catalog/site-fields";
import { showDay } from "../dates";
import { checkStaff, type StaffContext } from "../guard";
import type { Permission } from "../permissions";
import type { Actor } from "../store/types";
import type { StaffUser } from "../types";
import { EDITOR_TABS, diffFields, readSeriesForm, sourceOwnedKeys, type EditorTab } from "./fields";
import { checkPromotion, variantByCode } from "./promo-rules";
import type { CatalogActionState } from "./action-state";
import { bulkPlan, listHref, type RawParams } from "./rows";
import { bulkFromParams, loadSeries } from "./view";
import { bathReviewFor } from "./bath-review";

const e = t.errors;
const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const fail = (message: string, extra: Partial<CatalogActionState> = {}): CatalogActionState => ({ status: "error", message, at: Date.now(), ...extra });
const ok = (message: string): CatalogActionState => ({ status: "ok", message, at: Date.now() });
const actorOf = (u: StaffUser): Actor => ({ kind: "staff", id: u.id });

async function staffOr(permission: Permission, where: string): Promise<StaffContext | CatalogActionState> {
  const c = await checkStaff(permission, where);
  if (c.ok) return c.ctx;
  if (c.reason === "disabled") notFound();
  if (c.reason === "anonymous") redirect("/admin/vhod");
  return fail(e.forbidden);
}

/** след промяна, която излиза на сайта: публичните страници и панелът се зареждат наново, а агентът получава нов индекс */
function refreshSite() {
  catalog.refresh();
  invalidateAgentCatalogIndex();
  revalidatePath("/", "layout");
}

/** опит да се смени поле от източника: отказ и запис в журнала */
async function refuseOwned(ctx: StaffContext, where: string, owned: string[]): Promise<CatalogActionState> {
  await ctx.store.audit.record({
    actorKind: "staff",
    actorId: ctx.user.id,
    action: "deny",
    entity: "source_field",
    entityId: where,
    before: null,
    after: null,
    meta: { fields: owned.slice(0, 10) },
  });
  return fail(e.sourceOwned, { errors: Object.fromEntries(owned.map((k) => [k, e.sourceOwned])) });
}

/* ───────────────────────── Редакторът на серия ───────────────────────── */

async function seriesContext(ctx: StaffContext, form: FormData) {
  const found = await loadSeries(str(form, "seriya"));
  if (!found) return null;
  const codes = found.series.variants.map((v) => v.code);
  const record = await ctx.store.catalog.recordFor(found.series.id, codes);
  return { ...found, codes, record, version: Number.parseInt(str(form, "versia"), 10) || 0 };
}

export async function saveSeriesTab(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("catalog.edit", "catalog.saveDraft");
  if ("status" in ctx) return ctx;
  const tab = str(form, "razdel") as EditorTab;
  if (!EDITOR_TABS.includes(tab)) return fail(e.fix);
  const c = await seriesContext(ctx, form);
  if (!c) return fail(e.notFound);
  const current = c.record?.draft ?? c.record?.published ?? {};
  const { fields, errors, owned } = readSeriesForm(form, tab, current, c.series, c.categories);
  if (owned.length) return refuseOwned(ctx, c.series.slug, owned);
  if (Object.keys(errors).length) return { status: "error", message: e.fix, errors, at: Date.now() };
  const res = await ctx.store.catalog.saveDraft(c.record?.key ?? c.series.id, c.codes, c.version, fields, actorOf(ctx.user));
  if (!res.ok) {
    if (res.reason !== "conflict") return fail(e.noDraft);
    const now = res.current?.draft ?? res.current?.published ?? {};
    const show = (a: typeof fields, b: typeof fields) =>
      diffFields(a, b, c.series, c.categories)
        .map((d) => `${d.label}: ${d.after}`)
        .join(" · ") || t.diff.empty;
    return fail(e.conflict, { conflict: { mine: show(now, fields), now: show(fields, now) } });
  }
  revalidatePath("/admin", "layout");
  return ok(res.record.draft ? t.editor.saved : t.editor.savedSame);
}

async function draftStep(form: FormData, op: "publish" | "discard"): Promise<CatalogActionState> {
  const ctx = await staffOr("catalog.edit", `catalog.${op}`);
  if ("status" in ctx) return ctx;
  const owned = sourceOwnedKeys(form.keys());
  const c = await seriesContext(ctx, form);
  if (!c) return fail(e.notFound);
  if (owned.length) return refuseOwned(ctx, c.series.slug, owned);
  const key = c.record?.key ?? c.series.id;
  const res = op === "publish" ? await ctx.store.catalog.publish(key, c.codes, c.version, actorOf(ctx.user)) : await ctx.store.catalog.discardDraft(key, c.codes, c.version, actorOf(ctx.user));
  if (!res.ok) return fail(res.reason === "conflict" ? e.conflict : e.noDraft);
  if (op === "publish") refreshSite();
  else revalidatePath("/admin", "layout");
  return ok(op === "publish" ? t.editor.published : t.editor.discarded);
}

export async function publishSeries(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  return draftStep(form, "publish");
}

export async function discardSeriesDraft(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  return draftStep(form, "discard");
}

/* ───────────────────────── Редакция на едро ───────────────────────── */

export async function bulkApply(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("catalog.edit", "catalog.bulk");
  if ("status" in ctx) return ctx;
  const owned = sourceOwnedKeys(form.keys());
  if (owned.length) return refuseOwned(ctx, "bulk", owned);
  const raw: RawParams = {};
  for (const key of new Set(form.keys())) {
    const values = form.getAll(key).filter((v): v is string => typeof v === "string");
    raw[key] = values.length > 1 ? values : values[0];
  }
  const { view, params, rows, made } = await bulkFromParams(ctx.store, raw);
  if ("error" in made) return fail(made.error);
  if (!rows.length) return fail(t.bulk.nonePicked);
  const plan = bulkPlan(rows, made.patch, view.categories);
  const changed = plan.changes.length ? await ctx.store.catalog.bulkPublish(plan.changes, actorOf(ctx.user), randomUUID()) : 0;
  if (changed) refreshSite();
  const back = listHref({ ...params, page: 1 });
  redirect(`${back}${back.includes("?") ? "&" : "?"}gotovo=${changed}`);
}

/* ───────────────────────── Промоции ───────────────────────── */

export async function createPromotion(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("promotions.manage", "promotion.create");
  if ("status" in ctx) return ctx;
  const [all, existing] = await Promise.all([sourceCatalog.listSeries(), ctx.store.catalog.promotions()]);
  const input = { code: str(form, "kod"), price: str(form, "promo"), startsOn: str(form, "ot"), endsOn: str(form, "do") };
  const outcome = checkPromotion(input, all, existing, sofiaToday());
  if (!outcome.ok) return { status: "error", message: e.fix, errors: outcome.errors, at: Date.now() };
  const p = outcome.promotion;
  const unit = p.unit ? `/${p.unit}` : "";
  if (str(form, "potvardi") !== "1") {
    return {
      status: "preview",
      at: Date.now(),
      preview: {
        name: p.variantName,
        code: p.code,
        oldPrice: `${money(p.baseAmount)} €${unit}`,
        newPrice: `${money(p.price)} €${unit}`,
        firstDay: showDay(p.startsOn),
        lastDay: showDay(p.endsOn),
      },
    };
  }
  const res = await ctx.store.catalog.addPromotion(p, actorOf(ctx.user));
  if (!res.ok) {
    if (res.reason === "overlap") return { status: "error", message: e.fix, errors: { startsOn: t.promo.errors.overlap(res.with.startsOn, res.with.endsOn) }, at: Date.now() };
    return fail(t.promo.errors.notFound);
  }
  refreshSite();
  return ok(t.promo.created);
}

export async function stopPromotion(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("promotions.manage", "promotion.stop");
  if ("status" in ctx) return ctx;
  const res = await ctx.store.catalog.stopPromotion(str(form, "promotsia"), actorOf(ctx.user));
  if (!res.ok) return fail(t.promo.errors.notFound);
  refreshSite();
  return ok(t.promo.stopped);
}

/* ───────────────────────── Визуализатор ───────────────────────── */

export async function stopTrying(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("visualizer.stop", "visualizer.stop");
  if ("status" in ctx) return ctx;
  const hit = variantByCode(await sourceCatalog.listSeries(), str(form, "kod"));
  if (!hit) return fail(e.notFound);
  const reason = str(form, "prichina").replace(/\s+/gu, " ").trim().slice(0, 200) || t.tryable.stopDefault;
  await ctx.store.catalog.stopTry(hit.variant.code, reason, actorOf(ctx.user));
  refreshSite();
  return ok(t.tryable.stoppedNow);
}

export async function resumeTrying(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("visualizer.stop", "visualizer.resume");
  if ("status" in ctx) return ctx;
  await ctx.store.catalog.resumeTry(str(form, "kod"), actorOf(ctx.user));
  refreshSite();
  return ok(t.tryable.resumedNow);
}

export async function restrictBrand(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("visualizer.brand", "visualizer.brand.restrict");
  if ("status" in ctx) return ctx;
  const brand = str(form, "marka").trim();
  const reason = str(form, "prichina").replace(/\s+/gu, " ").trim().slice(0, 200);
  const known = new Set((await sourceCatalog.listSeries()).map((s) => s.brand).filter(Boolean));
  if (!known.has(brand) || !reason) return fail(t.tryable.brands.required);
  await ctx.store.catalog.restrictBrand(brand, reason, actorOf(ctx.user));
  refreshSite();
  return ok(t.tryable.stoppedNow);
}

export async function liftBrand(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("visualizer.brand", "visualizer.brand.lift");
  if ("status" in ctx) return ctx;
  await ctx.store.catalog.liftBrand(str(form, "marka"), actorOf(ctx.user));
  refreshSite();
  return ok(t.tryable.resumedNow);
}

/* ───────────────────────── Преглед на Баня ───────────────────────── */

/**
 * Решението на собственика за един продукт от опашката: предложената подкатегория, друга или „остава където е“.
 * Записва се като категория на сайта за серията (и когато е същата), публикува се веднага и влиза в журнала.
 */
export async function resolveBathReview(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("catalog.review", "catalog.bathReview");
  if ("status" in ctx) return ctx;
  const owned = sourceOwnedKeys(form.keys());
  if (owned.length) return refuseOwned(ctx, "bath-review", owned);
  const { queue, children, series } = await bathReviewFor(ctx.store);
  const item = queue.find((one) => one.slug === str(form, "seriya"));
  const source = item && series.find((one) => one.id === item.id);
  if (!item || !source) return fail(t.bathReview.notInQueue);
  const step = str(form, "reshenie");
  const target = step === "keep" ? item.categoryId : step === "accept" ? item.suggestedId : str(form, "categoryId");
  // „остава където е“ важи и за родителя; иначе само подкатегория на „Санитарен фаянс“
  if (!target || (step !== "keep" && !children.some((category) => category.id === target))) return fail(t.bathReview.badCategory, { errors: { categoryId: t.bathReview.badCategory } });
  const codes = source.variants.map((variant) => variant.code);
  const record = await ctx.store.catalog.recordFor(source.id, codes);
  await ctx.store.catalog.bulkPublish([{ key: record?.key ?? source.id, codes, patch: { categoryId: target } }], actorOf(ctx.user), randomUUID());
  refreshSite();
  return ok(target === item.categoryId ? t.bathReview.kept(source.name) : t.bathReview.saved(source.name, children.find((category) => category.id === target)?.name ?? ""));
}


/** „Каталог → Колекции“ (решение № 139): собственикът слага продукт в позната колекция или казва, че няма такава */
export async function resolveCollectionReview(_prev: CatalogActionState, form: FormData): Promise<CatalogActionState> {
  const ctx = await staffOr("catalog.review", "catalog.collectionReview");
  if ("status" in ctx) return ctx;
  const owned = sourceOwnedKeys(form.keys());
  if (owned.length) return refuseOwned(ctx, "collection-review", owned);
  const { collectionReviewFor } = await import("./collection-review");
  const { queue, options } = await collectionReviewFor(ctx.store);
  const item = queue.find((one) => one.series.slug === str(form, "seriya"));
  if (!item) return fail(t.collectionReview.notInQueue);
  const none = str(form, "reshenie") === "none";
  const choice = options.find((option) => option.value === str(form, "kolektsiya"));
  if (!none && !choice) return fail(t.collectionReview.badChoice, { errors: { kolektsiya: t.collectionReview.badChoice } });
  const codes = item.series.variants.map((variant) => variant.code);
  const record = await ctx.store.catalog.recordFor(item.series.id, codes);
  await ctx.store.catalog.bulkPublish([{ key: record?.key ?? item.series.id, codes, patch: { collectionRef: none ? "-" : choice!.value } }], actorOf(ctx.user), randomUUID());
  refreshSite();
  return ok(none ? t.collectionReview.savedNone(item.series.name) : t.collectionReview.saved(item.series.name, choice!.label));
}
