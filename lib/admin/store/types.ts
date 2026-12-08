/**
 * Границата към хранилището (ADMIN_PLAN.md, „Локален режим“). Нито един екран и нито едно сървърно действие на
 * панела не пипа данните освен през тези интерфейси. Сега ги изпълнява локалният файл (local.ts); после ги изпълнява
 * Supabase (таблиците от §3.1, промените през функции в базата в една транзакция), без промяна в екраните.
 *
 * Правило за всяка промяна: тя и записът в журнала стават заедно (в базата: тригерът `app.audit()`).
 */
import type { AuditEntry, StaffUser } from "../types";

import type { PublishedSiteData, SiteSeriesFields } from "@/lib/catalog/site-fields";
import type { BrandRestriction, PromotionRecord, SeriesSiteRecord, TryStop } from "../catalog/types";
import type { CheckRun, ContentKind, ContentRecord, ContentResult, ExtraPublish } from "../content/types";
import type { PublishedContent, PublishedRedirects } from "@/lib/content/types";

/** Кой прави промяната (за журнала) */
export interface Actor {
  kind: "staff" | "agent" | "system";
  id: string | null;
}

/* ───────────────────────── Служители ───────────────────────── */

export interface StaffRepository {
  list(): Promise<StaffUser[]>;
  get(id: string): Promise<StaffUser | null>;
}

/* ───────────────────────── Журнал ───────────────────────── */

export interface AuditQuery {
  actorId?: string;
  entity?: string;
  /** ГГГГ-ММ-ДД, включително */
  from?: string;
  to?: string;
  offset?: number;
  limit?: number;
}

export interface AuditRepository {
  /** само за събития без промяна на данни: отказ, износ, вход, изход */
  record(entry: Omit<AuditEntry, "id" | "at">): Promise<void>;
  list(query: AuditQuery): Promise<{ rows: AuditEntry[]; total: number }>;
}

/* ───────────────────────── Каталог: полетата на сайта ───────────────────────── */

export type SiteChangeResult =
  | { ok: true; record: SeriesSiteRecord }
  /** записът е сменен от друг служител: връща се сегашното състояние (null = още няма запис) */
  | { ok: false; reason: "conflict"; current: SeriesSiteRecord | null }
  | { ok: false; reason: "no_draft" };

/** Една серия в редакция на едро: проверените полета, които се сменят (lib/admin/catalog/bulk.ts) */
export interface BulkChange {
  key: string;
  codes: string[];
  patch: Partial<SiteSeriesFields>;
}

export type PromotionResult =
  | { ok: true; promotion: PromotionRecord }
  /** периодът се застъпва със съществуваща промоция на същия вариант */
  | { ok: false; reason: "overlap"; with: PromotionRecord }
  | { ok: false; reason: "not_found" };

/**
 * Полетата на сайта стоят отделно от данните на продуктите. Хранилището не може да пише код, име, размер, базова
 * цена, единица или снимки: такива методи няма. В базата същото пази разделението на таблиците (`*_site` срещу
 * `upstream_*`, ADMIN_PLAN §4.2).
 */
export interface CatalogSiteRepository {
  records(): Promise<SeriesSiteRecord[]>;
  /** записът на серията: по id или по кода на някой неин вариант */
  recordFor(seriesId: string, codes: string[]): Promise<SeriesSiteRecord | null>;
  /** записва чернова; успява само при очакваната версия (0 = още няма запис) */
  saveDraft(seriesId: string, codes: string[], expectedVersion: number, fields: SiteSeriesFields, actor: Actor): Promise<SiteChangeResult>;
  /** черновата става публикувана и излиза в публикувания образ */
  publish(seriesId: string, codes: string[], expectedVersion: number, actor: Actor): Promise<SiteChangeResult>;
  discardDraft(seriesId: string, codes: string[], expectedVersion: number, actor: Actor): Promise<SiteChangeResult>;
  /** редакция на едро: прилага се и се публикува наведнъж; връща броя на сменените серии */
  bulkPublish(changes: BulkChange[], actor: Actor, batchId: string): Promise<number>;

  promotions(): Promise<PromotionRecord[]>;
  /** атомарно: отказва, ако периодът се застъпва с друга неспряна промоция на същия код */
  addPromotion(p: Omit<PromotionRecord, "id" | "createdAt" | "createdBy" | "stoppedAt" | "stoppedBy">, actor: Actor): Promise<PromotionResult>;
  stopPromotion(id: string, actor: Actor): Promise<PromotionResult>;

  tryStops(): Promise<TryStop[]>;
  stopTry(code: string, reason: string, actor: Actor): Promise<void>;
  resumeTry(code: string, actor: Actor): Promise<void>;
  brandRestrictions(): Promise<BrandRestriction[]>;
  restrictBrand(brand: string, reason: string, actor: Actor): Promise<void>;
  liftBrand(brand: string, actor: Actor): Promise<void>;

  /** публикуваното, както го чете публичният сайт (без чернови) */
  published(): Promise<PublishedSiteData>;
}

/* ───────────────────────── Съдържание и SEO ───────────────────────── */

/**
 * Началната страница, страниците и въпросите, блогът, обектите, фактите, SEO и пренасочванията: един вид запис с
 * чернова, публикувана версия и история. Правата се проверяват преди хранилището (lib/admin/content/actions.ts).
 */
export interface ContentRepository {
  records(kind?: ContentKind): Promise<ContentRecord[]>;
  get(key: string): Promise<ContentRecord | null>;
  /** записва чернова; успява само при очакваната версия (0 = още няма запис) */
  saveDraft(key: string, kind: ContentKind, expectedVersion: number, doc: unknown, actor: Actor): Promise<ContentResult>;
  /**
   * черновата става публикувана (и излиза в публикувания образ) заедно с `extra` (пренасочването при смяна на
   * адреса); `slugOf` пази адресите на статиите да не се повтарят
   */
  publish(key: string, expectedVersion: number, actor: Actor, extra?: ExtraPublish[]): Promise<ContentResult>;
  discardDraft(key: string, expectedVersion: number, actor: Actor): Promise<ContentResult>;
  /** копира публикувана версия от историята в черновата (сайтът не се сменя до „Публикувай“) */
  restore(key: string, expectedVersion: number, n: number, actor: Actor): Promise<ContentResult>;
  /** внасяне: записва като публикувани само липсващите записи; връща броя */
  importPublished(items: ExtraPublish[], actor: Actor): Promise<number>;
  addRun(run: Omit<CheckRun, "id">): Promise<CheckRun>;
  runs(kind: CheckRun["kind"], limit?: number): Promise<CheckRun[]>;
  /** публикуваното, както го чете публичният сайт */
  published(): Promise<PublishedContent>;
  publishedRedirects(): Promise<PublishedRedirects>;
}

export interface AdminStore {
  /** "local" (файл на диска) или "supabase" */
  kind: string;
  staff: StaffRepository;
  audit: AuditRepository;
  catalog: CatalogSiteRepository;
  content: ContentRepository;
}
