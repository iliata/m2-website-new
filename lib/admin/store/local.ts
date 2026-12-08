/**
 * Локалното хранилище: един JSON файл на диска (по подразбиране `.admin-local/store.json`, не влиза в git).
 * Най-простото, което оцелява след рестарт на `next dev` и не иска нова зависимост.
 *
 * Всяка промяна минава под заключване (в процеса и между процесите, с папка-ключалка), чете файла наново,
 * проверява условието (няма отговорник / очакваната версия) и записва атомарно (временен файл + преименуване).
 * Така „само едно поемане успява“ важи и тук, както в базата с `update … where assignee_id is null`.
 *
 * Само за разработка и тестове: в продукционна версия `getStore()` не го дава (lib/admin/store/index.ts).
 */
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { sofiaDay } from "../dates";
import { invariantError } from "../inquiries/rules";
import { filterInquiries } from "../inquiries/query";
import type {
  AuditEntry,
  Inquiry,
  InquiryEvent,
  InquiryItem,
  InquiryItemPrice,
  InquiryNote,
  InquiryTask,
  StaffUser,
} from "../types";
import { emptySiteData, promoState, sofiaToday, type PublishedSiteData, type SiteSeriesFields } from "@/lib/catalog/site-fields";
import { mergeFields } from "../catalog/fields";
import type { BrandRestriction, PromotionRecord, SeriesSiteRecord, TryStop } from "../catalog/types";
import type { Actor, AdminStore, AuditQuery, BulkChange, ChangeResult, ClaimResult, InquiryChange, PromotionResult, SiteChangeResult, TaskQuery } from "./types";
import type { CheckRun, ContentRecord } from "../content/types";
import { contentFileFor, createLocalContent, publishedContentOf, publishedRedirectsOf, redirectsFileFor } from "./content-local";

export interface LocalData {
  format: 1;
  staff: StaffUser[];
  inquiries: Inquiry[];
  items: InquiryItem[];
  prices: InquiryItemPrice[];
  events: InquiryEvent[];
  notes: InquiryNote[];
  tasks: InquiryTask[];
  audit: AuditEntry[];
  /** последният номер на запитване (Z-2026-000123) */
  lastNumber: number;
  /** полетата на сайта по серия (`series_site`, `variant_site`) */
  seriesSite: SeriesSiteRecord[];
  promotions: PromotionRecord[];
  tryStops: TryStop[];
  brandRestrictions: BrandRestriction[];
  /** съдържанието и SEO (етап 4): записите и проверките на връзките и на картата на сайта */
  content: ContentRecord[];
  checkRuns: CheckRun[];
}

export const emptyData = (): LocalData => ({
  format: 1,
  staff: [],
  inquiries: [],
  items: [],
  prices: [],
  events: [],
  notes: [],
  tasks: [],
  audit: [],
  lastNumber: 0,
  seriesSite: [],
  promotions: [],
  tryStops: [],
  brandRestrictions: [],
  content: [],
  checkRuns: [],
});

export const defaultStoreFile = () => process.env.ADMIN_LOCAL_STORE || path.join(process.cwd(), ".admin-local", "store.json");
/** публикуваният образ за публичния сайт: до хранилището (lib/catalog/site-source.ts го чете) */
export const publishedFileFor = (storeFile: string) => path.join(path.dirname(storeFile), "site-published.json");

/* ───────────────────────── Заключване и запис ───────────────────────── */

const queues = new Map<string, Promise<unknown>>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function crossProcessLock(file: string): Promise<() => Promise<void>> {
  const dir = `${file}.lock`;
  await mkdir(path.dirname(file), { recursive: true });
  for (let i = 0; ; i++) {
    try {
      await mkdir(dir);
      return () => rm(dir, { recursive: true, force: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
      // остаряла ключалка (процесът е спрял по средата): махаме я след 10 s
      try {
        const s = await stat(dir);
        if (Date.now() - s.mtimeMs > 10_000) await rm(dir, { recursive: true, force: true });
      } catch {}
      if (i > 400) throw new Error("admin-local: хранилището е заключено");
      await sleep(5 + Math.random() * 20);
    }
  }
}

function serialized<T>(file: string, fn: () => Promise<T>): Promise<T> {
  const prev = queues.get(file) ?? Promise.resolve();
  const run = prev.then(async () => {
    const release = await crossProcessLock(file);
    try {
      return await fn();
    } finally {
      await release();
    }
  });
  queues.set(file, run.catch(() => undefined));
  return run;
}

async function readData(file: string): Promise<LocalData> {
  try {
    const data = JSON.parse(await readFile(file, "utf8")) as LocalData;
    return { ...emptyData(), ...data };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return emptyData();
    throw err;
  }
}

async function writeData(file: string, data: LocalData): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 1), "utf8");
  // Windows: преименуването понякога се отказва за миг, ако антивирусът чете файла
  for (let i = 0; ; i++) {
    try {
      await rename(tmp, file);
      return;
    } catch (err) {
      if (i > 20) throw err;
      await sleep(15);
    }
  }
}

/**
 * Симулирана грешка за проверката на таблото („Не успяхме да заредим“, не нула): ADMIN_LOCAL_FAIL=tasks или файл
 * `fail-tasks` до хранилището (scripts/check-admin.ts го създава и маха, без рестарт на сървъра).
 */
function failer(file: string) {
  return (part: string) => {
    const f = process.env.ADMIN_LOCAL_FAIL;
    if ((f && f.split(",").includes(part)) || existsSync(path.join(path.dirname(file), `fail-${part}`))) {
      throw new Error(`admin-local: симулирана грешка (${part})`);
    }
  };
}

/* ───────────────────────── Журнал ───────────────────────── */

const pick = (o: object, keys: string[]) => Object.fromEntries(keys.map((k) => [k, (o as Record<string, unknown>)[k] ?? null]));

function audit(data: LocalData, actor: Actor, e: Omit<AuditEntry, "id" | "at" | "actorKind" | "actorId">, at: string) {
  data.audit.push({ id: randomUUID(), at, actorKind: actor.kind, actorId: actor.id, ...e });
}

/** задачата на запитването: нова дата (мести отворената) или затваряне */
function applyTask(data: LocalData, inquiryId: string, op: InquiryChange["task"], actor: Actor, at: string) {
  if (!op) return;
  const open = data.tasks.find((t) => t.inquiryId === inquiryId && !t.doneAt);
  if (op.kind === "close") {
    if (!open) return;
    const before = { ...open };
    open.doneAt = at;
    audit(data, actor, { action: "update", entity: "inquiry_task", entityId: open.id, before: pick(before, ["dueOn", "doneAt"]), after: pick(open, ["dueOn", "doneAt"]), meta: null }, at);
    return;
  }
  if (open) {
    if (open.dueOn === op.dueOn && open.assigneeId === op.assigneeId) return;
    const before = { ...open };
    open.dueOn = op.dueOn;
    open.assigneeId = op.assigneeId;
    audit(data, actor, { action: "update", entity: "inquiry_task", entityId: open.id, before: pick(before, ["dueOn", "assigneeId"]), after: pick(open, ["dueOn", "assigneeId"]), meta: null }, at);
    return;
  }
  const task: InquiryTask = { id: randomUUID(), inquiryId, assigneeId: op.assigneeId, dueOn: op.dueOn, createdAt: at, doneAt: null };
  data.tasks.push(task);
  audit(data, actor, { action: "insert", entity: "inquiry_task", entityId: task.id, before: null, after: pick(task, ["inquiryId", "assigneeId", "dueOn"]), meta: null }, at);
}

/* ───────────────────────── Каталог: полетата на сайта ───────────────────────── */

const clean = (f: SiteSeriesFields): SiteSeriesFields => JSON.parse(JSON.stringify(f)) as SiteSeriesFields;
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** само сменените полета, за журнала: преди и след */
function changedFields(before: SiteSeriesFields, after: SiteSeriesFields) {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (k) => !same((before as Record<string, unknown>)[k], (after as Record<string, unknown>)[k]),
  );
  return { before: pick(before, keys), after: pick(after, keys), keys };
}

function findRecord(data: LocalData, seriesId: string, codes: string[]): SeriesSiteRecord | undefined {
  return data.seriesSite.find((r) => r.key === seriesId) ?? data.seriesSite.find((r) => r.codes.some((c) => codes.includes(c)));
}

export function publishedOf(data: LocalData): PublishedSiteData {
  const out = emptySiteData();
  for (const r of data.seriesSite) if (Object.keys(r.published).length) out.series[r.key] = { codes: r.codes, fields: r.published };
  out.promotions = data.promotions.map(({ id, code, price, startsOn, endsOn, stoppedAt }) => ({ id, code, price, startsOn, endsOn, stoppedAt }));
  for (const s of data.tryStops) out.tryStops[s.code] = s.reason;
  for (const b of data.brandRestrictions) out.restrictedBrands[b.brand] = b.reason;
  return out;
}

async function writePublished(storeFile: string, data: LocalData): Promise<void> {
  await writeJson(publishedFileFor(storeFile), publishedOf(data));
}

/** образите на съдържанието и на пренасочванията (lib/content/published.ts и proxy.ts ги четат) */
async function writeContentPublished(storeFile: string, data: LocalData): Promise<void> {
  await writeJson(contentFileFor(storeFile), publishedContentOf(data));
  await writeJson(redirectsFileFor(storeFile), publishedRedirectsOf(data));
}

async function writeJson(file: string, value: unknown): Promise<void> {
  const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(value), "utf8");
  for (let i = 0; ; i++) {
    try {
      await rename(tmp, file);
      return;
    } catch (err) {
      if (i > 20) throw err;
      await sleep(15);
    }
  }
}

/* ───────────────────────── Хранилището ───────────────────────── */

export interface LocalStore extends AdminStore {
  file: string;
  read(): Promise<LocalData>;
  /** само за скрипта с примерните данни и тестовете */
  replace(data: LocalData): Promise<void>;
}

export function createLocalStore(file: string = defaultStoreFile(), clock: () => Date = () => new Date()): LocalStore {
  const read = () => readData(file);
  const maybeFail = failer(file);
  const mutate = <T>(fn: (data: LocalData, at: string) => T | Promise<T>): Promise<T> =>
    serialized(file, async () => {
      const data = await readData(file);
      const at = clock().toISOString();
      const out = await fn(data, at);
      await writeData(file, data);
      return out;
    });
  /** промяна, която засяга публичния сайт: след записа се обновява и публикуваният образ */
  const mutatePublic = <T>(fn: (data: LocalData, at: string) => T | Promise<T>): Promise<T> =>
    serialized(file, async () => {
      const data = await readData(file);
      const at = clock().toISOString();
      const out = await fn(data, at);
      await writeData(file, data);
      await writePublished(file, data);
      return out;
    });
  /** публикуване на съдържание: след записа се обновяват образите на съдържанието и на пренасочванията */
  const mutateContent = <T>(fn: (data: LocalData, at: string) => T | Promise<T>): Promise<T> =>
    serialized(file, async () => {
      const data = await readData(file);
      const at = clock().toISOString();
      const out = await fn(data, at);
      await writeData(file, data);
      await writeContentPublished(file, data);
      return out;
    });
  const siteChange = (
    seriesId: string,
    codes: string[],
    expectedVersion: number,
    actor: Actor,
    change: (rec: SeriesSiteRecord, data: LocalData, at: string) => SiteChangeResult | void,
    publishes: boolean,
  ) =>
    (publishes ? mutatePublic : mutate)<SiteChangeResult>((data, at) => {
      const found = findRecord(data, seriesId, codes);
      if ((found?.version ?? 0) !== expectedVersion) return { ok: false, reason: "conflict", current: found ? { ...found } : null };
      const rec: SeriesSiteRecord =
        found ?? { key: seriesId, codes, published: {}, draft: null, version: 0, updatedAt: at, updatedBy: actor.id, publishedAt: null, publishedBy: null };
      const refused = change(rec, data, at);
      if (refused) return refused;
      if (!found) data.seriesSite.push(rec);
      // кодовете се опресняват: след прегрупиране записът следва вариантите си
      rec.codes = [...new Set(codes)];
      rec.version += 1;
      rec.updatedAt = at;
      rec.updatedBy = actor.id;
      return { ok: true, record: { ...rec } };
    });

  return {
    kind: "local",
    file,
    read,
    replace: (data) =>
      serialized(file, async () => {
        await writeData(file, data);
        await writePublished(file, { ...emptyData(), ...data });
        await writeContentPublished(file, { ...emptyData(), ...data });
      }),

    content: createLocalContent(read, mutate, mutateContent),

    staff: {
      async list() {
        return (await read()).staff;
      },
      async get(id) {
        return (await read()).staff.find((s) => s.id === id) ?? null;
      },
    },

    inquiries: {
      async list(q) {
        maybeFail("inquiries");
        const data = await read();
        const rows = filterInquiries(data.inquiries, data.tasks, q);
        const offset = Math.max(0, q.offset ?? 0);
        return { rows: rows.slice(offset, offset + (q.limit ?? 50)), total: rows.length };
      },
      async getByNumber(number) {
        return (await read()).inquiries.find((i) => i.number === number) ?? null;
      },
      async items(id) {
        return (await read()).items.filter((x) => x.inquiryId === id);
      },
      async prices(id) {
        return (await read()).prices.filter((x) => x.inquiryId === id);
      },
      async events(id) {
        return (await read()).events.filter((x) => x.inquiryId === id).sort((a, b) => a.at.localeCompare(b.at));
      },
      async notes(id) {
        return (await read()).notes.filter((x) => x.inquiryId === id).sort((a, b) => b.at.localeCompare(a.at));
      },

      claim: (id, actor) =>
        mutate<ClaimResult>((data, at) => {
          const inq = data.inquiries.find((i) => i.id === id);
          if (!inq) return { ok: false, reason: "not_found" };
          if (inq.assigneeId) return { ok: false, reason: "taken", takenBy: inq.assigneeId, current: { ...inq } };
          const before = pick(inq, ["status", "assigneeId", "version"]);
          inq.assigneeId = actor.id;
          if (inq.status === "new") inq.status = "in_progress";
          inq.version += 1;
          inq.updatedAt = at;
          data.events.push({ id: randomUUID(), inquiryId: id, at, actorId: actor.id, kind: "claimed", from: null, to: actor.id, detail: null });
          audit(data, actor, { action: "update", entity: "inquiry", entityId: inq.number, before, after: pick(inq, ["status", "assigneeId", "version"]), meta: { op: "claim" } }, at);
          return { ok: true, inquiry: { ...inq } };
        }),

      apply: (id, expectedVersion, change, actor) =>
        mutate<ChangeResult>((data, at) => {
          const inq = data.inquiries.find((i) => i.id === id);
          if (!inq) return { ok: false, reason: "not_found" };
          if (inq.version !== expectedVersion) return { ok: false, reason: "conflict", current: { ...inq } };
          const next: Inquiry = { ...inq, ...change.patch, version: inq.version + 1, updatedAt: at };
          const broken = invariantError(next);
          if (broken) throw new Error(`admin-local: отказан запис (${broken})`);
          const keys = [...Object.keys(change.patch), "version"];
          const before = pick(inq, keys);
          Object.assign(inq, next);
          for (const ev of change.events) data.events.push({ id: randomUUID(), inquiryId: id, at, actorId: actor.id, ...ev });
          audit(data, actor, { action: "update", entity: "inquiry", entityId: inq.number, before, after: pick(inq, keys), meta: null }, at);
          applyTask(data, id, change.task, actor, at);
          return { ok: true, inquiry: { ...inq } };
        }),

      addNote: (id, text, actor) =>
        mutate((data, at) => {
          const inq = data.inquiries.find((i) => i.id === id);
          if (!inq || !actor.id) return null;
          const note: InquiryNote = { id: randomUUID(), inquiryId: id, at, authorId: actor.id, text: text.trim() };
          data.notes.push(note);
          data.events.push({ id: randomUUID(), inquiryId: id, at, actorId: actor.id, kind: "note", from: null, to: null, detail: null });
          // в журнала без текста: бележката може да съдържа лични данни, а журналът се пази 12 месеца без тях (§10)
          audit(data, actor, { action: "insert", entity: "inquiry_note", entityId: note.id, before: null, after: { inquiry: inq.number, chars: note.text.length }, meta: null }, at);
          return note;
        }),
    },

    tasks: {
      async count(q: TaskQuery) {
        maybeFail("tasks");
        return selectTasks((await read()).tasks, q).length;
      },
      async list(q: TaskQuery) {
        maybeFail("tasks");
        return selectTasks((await read()).tasks, q);
      },
    },

    catalog: {
      async records() {
        maybeFail("catalog");
        return (await read()).seriesSite;
      },
      async recordFor(seriesId, codes) {
        return findRecord(await read(), seriesId, codes) ?? null;
      },
      saveDraft: (seriesId, codes, expectedVersion, fields, actor) =>
        siteChange(seriesId, codes, expectedVersion, actor, (rec, data, at) => {
          const next = clean(fields);
          const diff = changedFields(rec.draft ?? rec.published, next);
          // чернова, която е същата като публикуваното, не е чернова
          rec.draft = same(next, rec.published) ? null : next;
          audit(data, actor, { action: "update", entity: "series_site", entityId: rec.key, before: diff.before, after: diff.after, meta: { op: "draft" } }, at);
        }, false),
      publish: (seriesId, codes, expectedVersion, actor) =>
        siteChange(seriesId, codes, expectedVersion, actor, (rec, data, at) => {
          if (!rec.draft) return { ok: false, reason: "no_draft" };
          const diff = changedFields(rec.published, rec.draft);
          rec.published = rec.draft;
          rec.draft = null;
          rec.publishedAt = at;
          rec.publishedBy = actor.id;
          audit(data, actor, { action: "update", entity: "series_site", entityId: rec.key, before: diff.before, after: diff.after, meta: { op: "publish" } }, at);
        }, true),
      discardDraft: (seriesId, codes, expectedVersion, actor) =>
        siteChange(seriesId, codes, expectedVersion, actor, (rec, data, at) => {
          if (!rec.draft) return { ok: false, reason: "no_draft" };
          const diff = changedFields(rec.draft, rec.published);
          rec.draft = null;
          audit(data, actor, { action: "update", entity: "series_site", entityId: rec.key, before: diff.before, after: diff.after, meta: { op: "discard_draft" } }, at);
        }, false),
      bulkPublish: (changes, actor, batchId) =>
        mutatePublic((data, at) => {
          let changed = 0;
          for (const c of changes as BulkChange[]) {
            const found = findRecord(data, c.key, c.codes);
            const before = found?.published ?? {};
            const next = mergeFields(before, c.patch);
            const diff = changedFields(before, next);
            if (!diff.keys.length) continue;
            const rec: SeriesSiteRecord =
              found ?? { key: c.key, codes: c.codes, published: {}, draft: null, version: 0, updatedAt: at, updatedBy: actor.id, publishedAt: null, publishedBy: null };
            if (!found) data.seriesSite.push(rec);
            rec.published = next;
            // чернова в ход получава същата промяна, за да не я върне при публикуване
            if (rec.draft) rec.draft = mergeFields(rec.draft, c.patch);
            rec.codes = c.codes;
            rec.version += 1;
            rec.updatedAt = rec.publishedAt = at;
            rec.updatedBy = rec.publishedBy = actor.id;
            audit(data, actor, { action: "update", entity: "series_site", entityId: rec.key, before: diff.before, after: diff.after, meta: { op: "bulk", batch: batchId } }, at);
            changed++;
          }
          return changed;
        }),

      async promotions() {
        maybeFail("catalog");
        return (await read()).promotions;
      },
      addPromotion: (p, actor) =>
        mutatePublic<PromotionResult>((data, at) => {
          const today = sofiaToday(new Date(at));
          const clash = data.promotions.find(
            (x) => x.code === p.code && promoState(x, today) !== "finished" && x.startsOn <= p.endsOn && p.startsOn <= x.endsOn,
          );
          if (clash) return { ok: false, reason: "overlap", with: { ...clash } };
          const promotion: PromotionRecord = { ...p, id: randomUUID(), createdAt: at, createdBy: actor.id, stoppedAt: null, stoppedBy: null };
          data.promotions.push(promotion);
          audit(data, actor, { action: "insert", entity: "promotion", entityId: promotion.id, before: null, after: pick(promotion, ["code", "price", "startsOn", "endsOn", "baseAmount"]), meta: null }, at);
          return { ok: true, promotion };
        }),
      stopPromotion: (id, actor) =>
        mutatePublic<PromotionResult>((data, at) => {
          const promotion = data.promotions.find((x) => x.id === id);
          if (!promotion || promotion.stoppedAt) return { ok: false, reason: "not_found" };
          promotion.stoppedAt = at;
          promotion.stoppedBy = actor.id;
          audit(data, actor, { action: "update", entity: "promotion", entityId: id, before: { code: promotion.code, stoppedAt: null }, after: { code: promotion.code, stoppedAt: at }, meta: { op: "stop_early" } }, at);
          return { ok: true, promotion: { ...promotion } };
        }),

      async tryStops() {
        return (await read()).tryStops;
      },
      stopTry: (code, reason, actor) =>
        mutatePublic((data, at) => {
          if (data.tryStops.some((s) => s.code === code)) return;
          data.tryStops.push({ code, reason, at, by: actor.id });
          audit(data, actor, { action: "insert", entity: "try_stop", entityId: code, before: { stopped: false }, after: { stopped: true, reason }, meta: null }, at);
        }),
      resumeTry: (code, actor) =>
        mutatePublic((data, at) => {
          const stop = data.tryStops.find((s) => s.code === code);
          if (!stop) return;
          data.tryStops = data.tryStops.filter((s) => s.code !== code);
          audit(data, actor, { action: "delete", entity: "try_stop", entityId: code, before: { stopped: true, reason: stop.reason }, after: { stopped: false }, meta: null }, at);
        }),
      async brandRestrictions() {
        return (await read()).brandRestrictions;
      },
      restrictBrand: (brand, reason, actor) =>
        mutatePublic((data, at) => {
          if (data.brandRestrictions.some((b) => b.brand === brand)) return;
          data.brandRestrictions.push({ brand, reason, at, by: actor.id });
          audit(data, actor, { action: "insert", entity: "brand_restriction", entityId: brand, before: { restricted: false }, after: { restricted: true, reason }, meta: null }, at);
        }),
      liftBrand: (brand, actor) =>
        mutatePublic((data, at) => {
          const found = data.brandRestrictions.find((b) => b.brand === brand);
          if (!found) return;
          data.brandRestrictions = data.brandRestrictions.filter((b) => b.brand !== brand);
          audit(data, actor, { action: "delete", entity: "brand_restriction", entityId: brand, before: { restricted: true, reason: found.reason }, after: { restricted: false }, meta: null }, at);
        }),

      async published() {
        return publishedOf(await read());
      },
    },

    audit: {
      record: (entry) =>
        mutate((data, at) => {
          data.audit.push({ id: randomUUID(), at, ...entry });
        }),
      async list(q: AuditQuery) {
        const rows = (await read()).audit
          .filter((a) => (!q.actorId || a.actorId === q.actorId) && (!q.entity || a.entity === q.entity))
          .filter((a) => (!q.from || sofiaDay(a.at) >= q.from) && (!q.to || sofiaDay(a.at) <= q.to))
          .sort((a, b) => b.at.localeCompare(a.at));
        const offset = Math.max(0, q.offset ?? 0);
        return { rows: rows.slice(offset, offset + (q.limit ?? 100)), total: rows.length };
      },
    },
  };
}

function selectTasks(tasks: InquiryTask[], q: TaskQuery): InquiryTask[] {
  return tasks.filter(
    (t) => !t.doneAt && (!q.assigneeId || t.assigneeId === q.assigneeId) && (q.due === "today" ? t.dueOn === q.today : t.dueOn < q.today),
  );
}
