/**
 * Съдържанието в локалното хранилище (етап 4): записите с чернова, публикувана версия и история, проверките на
 * връзките и на картата на сайта. Всяка промяна и записът ѝ в журнала стават заедно (под заключването на local.ts).
 * Публикуването обновява и двата образа за сайта: `content-published.json` и `redirects-published.json`.
 */
import { randomUUID } from "node:crypto";
import path from "node:path";
import type { AuditEntry } from "../types";
import type { CheckRun, ContentKind, ContentRecord, ContentResult, ExtraPublish } from "../content/types";
import { emptyContent, emptyRedirects, type PostDoc, type PublishedContent, type PublishedRedirects, type RedirectDoc } from "@/lib/content/types";
import type { Actor, ContentRepository } from "./types";

/** колко публикувани версии се пазят за „Върни“ */
export const HISTORY_LIMIT = 20;
/** колко проверки се пазят */
const RUNS_LIMIT = 30;

export interface ContentData {
  content: ContentRecord[];
  checkRuns: CheckRun[];
  audit: AuditEntry[];
}

export const contentFileFor = (storeFile: string) => path.join(path.dirname(storeFile), "content-published.json");
export const redirectsFileFor = (storeFile: string) => path.join(path.dirname(storeFile), "redirects-published.json");

export function publishedContentOf(data: Pick<ContentData, "content">): PublishedContent {
  const out = emptyContent();
  for (const r of data.content) if (r.kind !== "redirect" && r.published !== null) out.docs[r.key] = r.published;
  return out;
}

export function publishedRedirectsOf(data: Pick<ContentData, "content">): PublishedRedirects {
  const out = emptyRedirects();
  for (const r of data.content) if (r.kind === "redirect" && r.published !== null) out.redirects.push(r.published as RedirectDoc);
  out.redirects.sort((a, b) => a.from.localeCompare(b.from));
  return out;
}

/* ───────────────────────── Журнал: само сменените полета, без дългите текстове ───────────────────────── */

const short = (v: unknown): unknown => {
  if (typeof v === "string") return v.length > 300 ? `${v.slice(0, 300)}… (${v.length} знака)` : v;
  const s = JSON.stringify(v ?? null);
  return s.length > 600 ? `(${s.length} знака)` : v ?? null;
};

export function docDiff(before: unknown, after: unknown): { before: Record<string, unknown> | null; after: Record<string, unknown> | null } {
  const a = (before && typeof before === "object" ? before : {}) as Record<string, unknown>;
  const b = (after && typeof after === "object" ? after : {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null));
  if (!keys.length) return { before: null, after: null };
  return { before: Object.fromEntries(keys.map((k) => [k, short(a[k])])), after: Object.fromEntries(keys.map((k) => [k, short(b[k])])) };
}

/* ───────────────────────── Хранилището ───────────────────────── */

type Mutate = <T>(fn: (data: ContentData, at: string) => T | Promise<T>) => Promise<T>;

const copy = <T>(x: T): T => (x === null || x === undefined ? x : (JSON.parse(JSON.stringify(x)) as T));
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function audit(data: ContentData, actor: Actor, at: string, e: Pick<AuditEntry, "action" | "entityId" | "before" | "after" | "meta">) {
  data.audit.push({ id: randomUUID(), at, actorKind: actor.kind, actorId: actor.id, entity: "content", ...e });
}

/** адресът на статия, ако записът е статия */
const slugOf = (doc: unknown) => (doc && typeof doc === "object" && typeof (doc as PostDoc).slug === "string" ? (doc as PostDoc).slug : null);

/** друга статия (публикувана или чернова) със същия адрес */
function slugClash(data: ContentData, key: string, doc: unknown): string | null {
  const slug = slugOf(doc);
  if (!slug) return null;
  for (const r of data.content) {
    if (r.kind !== "post" || r.key === key) continue;
    if (slugOf(r.published) === slug || slugOf(r.draft) === slug) return r.key;
  }
  return null;
}

function publishInto(data: ContentData, rec: ContentRecord, doc: unknown, actor: Actor, at: string, meta: Record<string, unknown>) {
  const diff = docDiff(rec.published, doc);
  rec.published = copy(doc);
  const n = (rec.history.at(-1)?.n ?? 0) + 1;
  rec.history = [...rec.history, { n, doc: copy(doc), at, by: actor.id }].slice(-HISTORY_LIMIT);
  rec.publishedAt = at;
  rec.publishedBy = actor.id;
  rec.version += 1;
  rec.updatedAt = at;
  rec.updatedBy = actor.id;
  audit(data, actor, at, { action: "update", entityId: rec.key, before: diff.before, after: diff.after, meta: { op: "publish", kind: rec.kind, n, ...meta } });
}

function blank(key: string, kind: ContentKind, at: string, actor: Actor): ContentRecord {
  return { key, kind, published: null, draft: null, version: 0, history: [], updatedAt: at, updatedBy: actor.id, publishedAt: null, publishedBy: null };
}

export function createLocalContent(read: () => Promise<ContentData>, mutate: Mutate, mutatePublic: Mutate): ContentRepository {
  return {
    async records(kind) {
      const all = (await read()).content;
      return kind ? all.filter((r) => r.kind === kind) : all;
    },
    async get(key) {
      return (await read()).content.find((r) => r.key === key) ?? null;
    },

    saveDraft: (key, kind, expectedVersion, doc, actor) =>
      mutate<ContentResult>((data, at) => {
        const found = data.content.find((r) => r.key === key);
        if ((found?.version ?? 0) !== expectedVersion) return { ok: false, reason: "conflict", current: found ? copy(found) : null };
        const clash = slugClash(data, key, doc);
        if (clash) return { ok: false, reason: "slug_taken", by: clash };
        const rec = found ?? blank(key, kind, at, actor);
        const diff = docDiff(rec.draft ?? rec.published, doc);
        // чернова, която е същата като публикуваното, не е чернова
        rec.draft = rec.published !== null && same(doc, rec.published) ? null : copy(doc);
        rec.version += 1;
        rec.updatedAt = at;
        rec.updatedBy = actor.id;
        if (!found) data.content.push(rec);
        audit(data, actor, at, { action: found ? "update" : "insert", entityId: key, before: diff.before, after: diff.after, meta: { op: "draft", kind } });
        return { ok: true, record: copy(rec) };
      }),

    publish: (key, expectedVersion, actor, extra = []) =>
      mutatePublic<ContentResult>((data, at) => {
        const rec = data.content.find((r) => r.key === key);
        if ((rec?.version ?? 0) !== expectedVersion) return { ok: false, reason: "conflict", current: rec ? copy(rec) : null };
        if (!rec || rec.draft === null) return { ok: false, reason: "no_draft" };
        const clash = slugClash(data, key, rec.draft);
        if (clash) return { ok: false, reason: "slug_taken", by: clash };
        publishInto(data, rec, rec.draft, actor, at, {});
        rec.draft = null;
        for (const x of extra) {
          let other = data.content.find((r) => r.key === x.key);
          if (!other) {
            other = blank(x.key, x.kind, at, actor);
            data.content.push(other);
          }
          publishInto(data, other, x.doc, actor, at, { with: key });
          if (other.draft !== null && same(other.draft, x.doc)) other.draft = null;
        }
        return { ok: true, record: copy(rec) };
      }),

    discardDraft: (key, expectedVersion, actor) =>
      mutate<ContentResult>((data, at) => {
        const rec = data.content.find((r) => r.key === key);
        if ((rec?.version ?? 0) !== expectedVersion) return { ok: false, reason: "conflict", current: rec ? copy(rec) : null };
        if (!rec || rec.draft === null) return { ok: false, reason: "no_draft" };
        const diff = docDiff(rec.draft, rec.published);
        rec.draft = null;
        rec.version += 1;
        rec.updatedAt = at;
        rec.updatedBy = actor.id;
        // предложение, което никога не е публикувано, се маха изцяло
        if (rec.published === null) data.content = data.content.filter((r) => r !== rec);
        audit(data, actor, at, { action: "update", entityId: key, before: diff.before, after: diff.after, meta: { op: "discard_draft", kind: rec.kind } });
        return { ok: true, record: copy(rec) };
      }),

    restore: (key, expectedVersion, n, actor) =>
      mutate<ContentResult>((data, at) => {
        const rec = data.content.find((r) => r.key === key);
        if ((rec?.version ?? 0) !== expectedVersion) return { ok: false, reason: "conflict", current: rec ? copy(rec) : null };
        const old = rec?.history.find((h) => h.n === n);
        if (!rec || !old) return { ok: false, reason: "no_version" };
        const diff = docDiff(rec.draft ?? rec.published, old.doc);
        rec.draft = same(old.doc, rec.published) ? null : copy(old.doc);
        rec.version += 1;
        rec.updatedAt = at;
        rec.updatedBy = actor.id;
        audit(data, actor, at, { action: "update", entityId: key, before: diff.before, after: diff.after, meta: { op: "restore", kind: rec.kind, n } });
        return { ok: true, record: copy(rec) };
      }),

    importPublished: (items, actor) =>
      mutatePublic((data, at) => {
        let added = 0;
        for (const x of items as ExtraPublish[]) {
          if (data.content.some((r) => r.key === x.key)) continue;
          const rec = blank(x.key, x.kind, at, actor);
          rec.published = copy(x.doc);
          rec.history = [{ n: 1, doc: copy(x.doc), at, by: actor.id }];
          rec.publishedAt = at;
          rec.publishedBy = actor.id;
          rec.version = 1;
          data.content.push(rec);
          added++;
        }
        if (added) audit(data, actor, at, { action: "insert", entityId: "import", before: null, after: { records: added }, meta: { op: "import" } });
        return added;
      }),

    addRun: (run) =>
      mutate((data) => {
        const full: CheckRun = { ...run, id: randomUUID() };
        data.checkRuns = [...data.checkRuns, full].slice(-RUNS_LIMIT);
        return full;
      }),
    async runs(kind, limit = 10) {
      return (await read()).checkRuns
        .filter((r) => r.kind === kind)
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, limit);
    },

    async published() {
      return publishedContentOf(await read());
    },
    async publishedRedirects() {
      return publishedRedirectsOf(await read());
    },
  };
}
