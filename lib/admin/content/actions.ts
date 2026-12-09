"use server";
/**
 * Сървърните действия на „Съдържание“, „SEO“ и „Фирма и правни текстове“. Всяко минава през `checkStaff` (правата на
 * сървъра; всеки отказ е в журнала), после през проверката на записа (validate.ts) и чак тогава през хранилището,
 * което пише и журнала. Правните текстове, фирмените факти и пренасочванията ги публикува само собственикът.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { contentAdminText as t } from "@/content/admin-content";
import { homeRedirectDecisions } from "@/content/redirect-decisions";
import { catalog } from "@/lib/catalog";
import { isLive } from "@/lib/content";
import { resetContentCache } from "@/lib/content/published";
import { buildRedirectTable } from "@/lib/content/redirect-table";
import { createRouteResolver, pathOnly } from "@/lib/content/routes";
import { seoEntries } from "@/lib/content/seo";
import { sitemapEntries } from "@/lib/content/sitemap";
import { LOCATION_IDS, PAGE_IDS, keys, type HomeBlocks, type LocationId, type PageId, type PostDoc, type RedirectDoc } from "@/lib/content/types";
import { checkStaff, type StaffContext } from "../guard";
import { can, type Permission } from "../permissions";
import type { Actor } from "../store/types";
import type { StaffUser } from "../types";
import type { ContentActionState } from "./action-state";
import { checkLinks } from "./links";
import { collectPageLinks } from "./page-links";
import { draftPermission, kindOfKey, publishPermission } from "./rights";
import type { ContentKind, ExtraPublish, LinkProblem } from "./types";
import { isLocalImage, readDoc, type Errors } from "./validate";
import { baseRedirects, defaultFor, postRows } from "./view";

const e = t.errors;
const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const fail = (message: string, extra: Partial<ContentActionState> = {}): ContentActionState => ({ status: "error", message, at: Date.now(), ...extra });
const ok = (message: string): ContentActionState => ({ status: "ok", message, at: Date.now() });
const actorOf = (u: StaffUser): Actor => ({ kind: "staff", id: u.id });

async function staffOr(permission: Permission, where: string): Promise<StaffContext | ContentActionState> {
  const c = await checkStaff(permission, where);
  if (c.ok) return c.ctx;
  if (c.reason === "disabled") notFound();
  if (c.reason === "anonymous") redirect("/admin/vhod");
  return fail(e.forbidden);
}

/**
 * Първата проверка на всяко действие, преди да се чете формата: в продукция (панелът е затворен) 404, без вход към
 * екрана за вход. Правото за конкретния запис се проверява след това, когато видът му е известен.
 */
async function gate(where: string) {
  const c = await checkStaff("content.read", where);
  if (c.ok) return;
  if (c.reason === "disabled") notFound();
  if (c.reason === "anonymous") redirect("/admin/vhod");
}

/** Ключът от формата: само познатите видове записи */async function knownKey(key: string): Promise<ContentKind | null> {
  const kind = kindOfKey(key);
  const rest = key.slice(key.indexOf(":") + 1);
  switch (kind) {
    case "home":
    case "faq":
    case "facts":
      return kind;
    case "page":
    case "legal":
      return PAGE_IDS.includes(rest as PageId) ? kind : null;
    case "location":
    case "visit":
      return LOCATION_IDS.includes(rest as LocationId) ? kind : null;
    case "post":
      return /^[a-z0-9-]{1,40}$/i.test(rest) ? kind : null;
    case "seo": {
      const entries = await seoEntries(await catalog.categories());
      return entries.some((x) => x.path === rest) ? kind : null;
    }
    case "redirect":
      return /^\/(?:bg(?:\/|$)|blog\/)[^\s<>"']*$/.test(rest) ? kind : null;
    default:
      return null;
  }
}

/**
 * След „Публикувай“: публичният сайт се обновява веднага. Първо се забравя краткият кеш на публикуваното, после
 * всички страници се отбелязват за построяване наново (и статичните, и блогът с неговия час). Черновите не минават
 * оттук: те не са във файла, който сайтът чете.
 */
function refreshSite() {
  resetContentCache();
  revalidatePath("/", "layout");
}

/* ───────────────────────── Допълнителни проверки по вид ───────────────────────── */

const publicFile = (src: string) => existsSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", decodeURI(src.split("?")[0])));

async function extraChecks(kind: ContentKind, key: string, doc: unknown, errors: Errors): Promise<void> {
  if (kind === "home") {
    const home = doc as HomeBlocks;
    for (const id of ["banner", "story", "visit"] as const) {
      const src = home[id].image?.src;
      if (src && isLocalImage(src) && !errors[`${id}.image.src`] && !publicFile(src)) errors[`${id}.image.src`] = e.imageMissing;
    }
    if (home.offers.series.length && !errors["offers.series"]) {
      const visible = new Set((await catalog.listSeries()).map((s) => s.slug));
      if (home.offers.series.some((s) => !visible.has(s))) errors["offers.series"] = e.seriesUnknown;
    }
    const resolver = await createRouteResolver();
    for (const id of ["materials", "try", "offers", "banner", "story", "visit"] as const) {
      const b = home[id] as { link?: { href: string } | null; action?: { href: string } | null };
      const link = b.link ?? b.action;
      const field = b.link !== undefined ? `${id}.link.href` : `${id}.action.href`;
      if (link?.href && !errors[field] && resolver.resolve(link.href).status !== 200) errors[field] = e.targetMissing;
    }
  }
  if (kind === "post") {
    const post = doc as PostDoc;
    if (post.image && isLocalImage(post.image) && !errors.image && !publicFile(post.image)) errors.image = e.imageMissing;
  }
  if (kind === "redirect") {
    const r = doc as RedirectDoc;
    if (r.to && !errors.to) {
      const resolver = await createRouteResolver();
      const answer = resolver.resolve(r.to);
      if (answer.status === 308) errors.to = e.targetChain;
      else if (answer.status === 404) {
        // целта може да е друг стар адрес само ако той води до страница; иначе е верига или кръг
        errors.to = pathOnly(r.to)?.startsWith("/bg") ? e.targetChain : e.targetMissing;
      }
    }
  }
  void key;
}

/** Статията сменя адреса си или се маха: нужно е пренасочване от стария адрес */
async function postRedirect(ctx: StaffContext, key: string, doc: PostDoc): Promise<ExtraPublish | null> {
  const record = await ctx.store.content.get(key);
  const before = (record?.published ?? defaultFor(key)) as PostDoc | null;
  if (!before || before.archived || !isLive(before)) return null;
  if (before.slug === doc.slug && !doc.archived) return null;
  const from = `/blog/${before.slug}`;
  const to = doc.archived ? "/blog" : `/blog/${doc.slug}`;
  return { key: keys.redirect(from), kind: "redirect", doc: { from, to, decision: doc.archived ? "Махната статия: води към блога." : "Новият адрес на статията." } satisfies RedirectDoc };
}

async function slugTaken(ctx: StaffContext, key: string, doc: PostDoc): Promise<boolean> {
  const id = key.slice(5);
  return (await postRows(ctx.store)).some((p) => p.id !== id && (p.doc.slug === doc.slug || p.live?.slug === doc.slug));
}

/* ───────────────────────── Чернова и публикуване ───────────────────────── */

/**
 * „Запази черновата“ (op=draft) и „Публикувай“ (op=publish). При публикуване формата първо се записва като чернова,
 * после черновата излиза на сайта. Без право за публикуване черновата остава като предложение.
 */
export async function saveContent(_prev: ContentActionState, form: FormData): Promise<ContentActionState> {
  await gate("content.saveContent");
  const key = str(form, "kluch");
  const kind = await knownKey(key);
  if (!kind) return fail(e.notFound);
  const op = str(form, "op") === "publish" ? "publish" : "draft";
  const ctx = await staffOr(draftPermission(kind), `content.${op} ${key}`);
  if ("status" in ctx) return ctx;
  const actor = actorOf(ctx.user);

  const { doc, errors } = readDoc(kind, key, str(form, "doc"));
  if (doc === null) return fail(errors.doc ?? e.broken);
  await extraChecks(kind, key, doc, errors);
  if (kind === "post" && !errors.slug && (await slugTaken(ctx, key, doc as PostDoc))) errors.slug = e.slugTaken;
  if (Object.keys(errors).length) return { status: "error", message: e.fix, errors, at: Date.now() };

  let version = Number.parseInt(str(form, "versia"), 10) || 0;
  const current = await ctx.store.content.get(key);
  const same = JSON.stringify(doc) === JSON.stringify(current?.draft ?? null);
  if (!same) {
    const saved = await ctx.store.content.saveDraft(key, kind, version, doc, actor);
    if (!saved.ok) return saved.reason === "slug_taken" ? fail(e.fix, { errors: { slug: e.slugTaken } }) : fail(e.conflict, { conflict: true });
    version = saved.record.version;
    if (op === "draft") {
      revalidatePath("/admin", "layout");
      return ok(saved.record.draft === null ? t.done.savedSame : kind === "redirect" && !can(ctx.user.role, "redirects.publish") ? t.done.proposed : t.done.saved);
    }
    if (saved.record.draft === null) return ok(t.done.savedSame);
  } else if (op === "draft") return ok(t.done.saved);

  // „Публикувай“: правото се проверява на сървъра (отказът е в журнала)
  const pub = await checkStaff(publishPermission(kind), `content.publish ${key}`);
  if (!pub.ok) {
    revalidatePath("/admin", "layout");
    return fail(pub.reason === "forbidden" ? e.ownerPublishes : e.forbidden);
  }
  const extra: ExtraPublish[] = [];
  if (kind === "post") {
    const r = await postRedirect(ctx, key, doc as PostDoc);
    if (r) {
      if (!can(ctx.user.role, "redirects.publish")) {
        // редакторът: пренасочването остава предложение, статията чака собственика
        const proposal = await ctx.store.content.get(r.key);
        await ctx.store.content.saveDraft(r.key, "redirect", proposal?.version ?? 0, r.doc, actor);
        await ctx.store.audit.record({ actorKind: "staff", actorId: ctx.user.id, action: "deny", entity: "permission", entityId: "redirects.publish", before: null, after: null, meta: { role: ctx.user.role, where: `content.publish ${key}` } });
        revalidatePath("/admin", "layout");
        return fail(e.redirectNeedsOwner);
      }
      extra.push(r);
    }
  }
  const res = await ctx.store.content.publish(key, version, actor, extra);
  if (!res.ok) {
    if (res.reason === "slug_taken") return fail(e.fix, { errors: { slug: e.slugTaken } });
    return fail(res.reason === "conflict" ? e.conflict : e.noDraft, { conflict: res.reason === "conflict" });
  }
  refreshSite();
  return ok(extra.length ? t.done.publishedWithRedirect : t.done.published);
}

/** „Публикувай“ на вече запазена чернова (предложение), без да се праща формата */
export async function publishDraft(_prev: ContentActionState, form: FormData): Promise<ContentActionState> {
  await gate("content.publishDraft");
  const key = str(form, "kluch");
  const kind = await knownKey(key);
  if (!kind) return fail(e.notFound);
  const ctx = await staffOr(publishPermission(kind), `content.publish ${key}`);
  if ("status" in ctx) return ctx.status === "error" && ctx.message === e.forbidden ? fail(e.ownerPublishes) : ctx;
  const record = await ctx.store.content.get(key);
  if (!record?.draft) return fail(e.noDraft);
  const { errors } = readDoc(kind, key, JSON.stringify(record.draft));
  await extraChecks(kind, key, record.draft, errors);
  if (Object.keys(errors).length) return fail(`${e.fix} ${Object.values(errors)[0]}`);
  const extra: ExtraPublish[] = [];
  if (kind === "post") {
    const r = await postRedirect(ctx, key, record.draft as PostDoc);
    if (r && !can(ctx.user.role, "redirects.publish")) return fail(e.redirectNeedsOwner);
    if (r) extra.push(r);
  }
  const res = await ctx.store.content.publish(key, Number.parseInt(str(form, "versia"), 10) || 0, actorOf(ctx.user), extra);
  if (!res.ok) return fail(res.reason === "conflict" ? e.conflict : res.reason === "slug_taken" ? e.slugTaken : e.noDraft, { conflict: res.reason === "conflict" });
  refreshSite();
  return ok(extra.length ? t.done.publishedWithRedirect : t.done.published);
}

export async function discardContent(_prev: ContentActionState, form: FormData): Promise<ContentActionState> {
  await gate("content.discardContent");
  const key = str(form, "kluch");
  const kind = await knownKey(key);
  if (!kind) return fail(e.notFound);
  const ctx = await staffOr(draftPermission(kind), `content.discard ${key}`);
  if ("status" in ctx) return ctx;
  const res = await ctx.store.content.discardDraft(key, Number.parseInt(str(form, "versia"), 10) || 0, actorOf(ctx.user));
  if (!res.ok) return fail(res.reason === "conflict" ? e.conflict : e.noDraft, { conflict: res.reason === "conflict" });
  revalidatePath("/admin", "layout");
  return ok(t.done.discarded);
}

export async function restoreContent(_prev: ContentActionState, form: FormData): Promise<ContentActionState> {
  await gate("content.restoreContent");
  const key = str(form, "kluch");
  const kind = await knownKey(key);
  if (!kind) return fail(e.notFound);
  const ctx = await staffOr(draftPermission(kind), `content.restore ${key}`);
  if ("status" in ctx) return ctx;
  const n = Number.parseInt(str(form, "n"), 10);
  const res = await ctx.store.content.restore(key, Number.parseInt(str(form, "versia"), 10) || 0, n, actorOf(ctx.user));
  if (!res.ok) return fail(res.reason === "conflict" ? e.conflict : e.noVersion, { conflict: res.reason === "conflict" });
  revalidatePath("/admin", "layout");
  return ok(t.done.restored(n));
}

/* ───────────────────────── Проверки: връзките и картата на сайта ───────────────────────── */

/** „Провери връзките“: всички стари адреси, целите им и вътрешните връзки на публикуваните страници; само локално */
export async function runLinkCheck(): Promise<ContentActionState> {
  const ctx = await staffOr("redirects.read", "redirects.check");
  if ("status" in ctx) return ctx;
  const at = new Date().toISOString();
  try {
    const [resolver, overrides, pages] = await Promise.all([createRouteResolver(), ctx.store.content.publishedRedirects(), collectPageLinks()]);
    const table = buildRedirectTable(baseRedirects(), overrides.redirects);
    const result = checkLinks({ base: baseRedirects(), overrides: overrides.redirects, table, resolve: resolver.resolve, pathOf: pathOnly, homeDecisions: homeRedirectDecisions, pages });
    await ctx.store.content.addRun({ kind: "links", at, by: ctx.user.id, ok: true, count: result.count, problems: result.problems.slice(0, 500) });
    revalidatePath("/admin", "layout");
    return ok(t.done.checked(result.count, result.problems.length));
  } catch (err) {
    const problem: LinkProblem = { kind: "error", from: "", to: null, where: "redirect", detail: err instanceof Error ? err.message : String(err) };
    await ctx.store.content.addRun({ kind: "links", at, by: ctx.user.id, ok: false, count: 0, problems: [problem] });
    revalidatePath("/admin", "layout");
    return fail(e.checkFailed);
  }
}

/** „Провери картата“: всеки адрес в sitemap.xml трябва да отваря страница (200) и да не е пренасочване */
export async function runSitemapCheck(): Promise<ContentActionState> {
  const ctx = await staffOr("redirects.read", "sitemap.check");
  if ("status" in ctx) return ctx;
  const at = new Date().toISOString();
  try {
    const [entries, resolver, overrides] = await Promise.all([sitemapEntries(), createRouteResolver(), ctx.store.content.publishedRedirects()]);
    const table = buildRedirectTable(baseRedirects(), overrides.redirects);
    const problems: LinkProblem[] = [];
    const seen = new Set<string>();
    for (const entry of entries) {
      if (seen.has(entry.path)) problems.push({ kind: "error", from: entry.path, to: null, where: "sitemap", detail: "два пъти" });
      seen.add(entry.path);
      const answer = resolver.resolve(entry.path);
      if (answer.status === 308) problems.push({ kind: "chain", from: entry.path, to: answer.to, where: "sitemap", detail: "" });
      else if (answer.status === 404) problems.push({ kind: "missing", from: entry.path, to: null, where: "sitemap", detail: "" });
      else if (table.exact.has(entry.path)) problems.push({ kind: "chain", from: entry.path, to: table.exact.get(entry.path)!, where: "sitemap", detail: "" });
    }
    await ctx.store.content.addRun({ kind: "sitemap", at, by: ctx.user.id, ok: problems.length === 0, count: entries.length, problems: problems.slice(0, 500) });
    revalidatePath("/admin", "layout");
    return ok(t.done.checked(entries.length, problems.length));
  } catch (err) {
    await ctx.store.content.addRun({ kind: "sitemap", at, by: ctx.user.id, ok: false, count: 0, problems: [{ kind: "error", from: "", to: null, where: "sitemap", detail: err instanceof Error ? err.message : String(err) }] });
    revalidatePath("/admin", "layout");
    return fail(e.checkFailed);
  }
}
