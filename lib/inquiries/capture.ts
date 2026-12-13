/**
 * Единственият път, по който сайтът създава запитване (R1). Всеки вход минава оттук:
 * ограничение по адрес → скритото поле → проверка → сверяване на продуктите с каталога → един запис в хранилището.
 * Нищо не се праща навън: няма имейл, Telegram, ERP или модел. Записът не носи цени.
 *
 * Всичко външно (хранилище, ограничител, каталог, часовник) се подава отвън, за да се тества без сървър.
 */
import { createHash, randomUUID } from "node:crypto";
import type { Surface } from "@/lib/visualizer/studio-types";
import type { RateLimiter } from "./rate-limit";
import type { InquiryStore, NewInquiry } from "./store";
import type { Inquiry, InquiryDoorConfig, InquiryItem, PreferredContact } from "./types";
import { isHoneypotFilled, validateSubmission, type FieldErrors, type RawItem, type ValidSubmission } from "./validate";

/** Какво казва каталогът за един вариант: само публичното, без цена */
export interface ResolvedProduct {
  code: string;
  name: string;
  /** id от стария сайт, ако данните го носят */
  legacyElem?: string;
}

/** Търси варианта по код или по id; null → няма го в каталога */
export type ProductResolver = (ref: { code?: string; variantId?: string }) => Promise<ResolvedProduct | null>;

/**
 * Чете конфигурация на врата срещу данните на конфигуратора (lib/doors/inquiry.ts). null → не е валидна
 * конфигурация (непозната опция, непълен избор, противоречие).
 */
export type DoorConfigResolver = (share: string) => Promise<{ config: InquiryDoorConfig; name: string; variantId?: string } | null>;

export interface CaptureDeps {
  store: InquiryStore;
  limiter: RateLimiter;
  resolveProduct: ProductResolver;
  /** липсва → сайтът няма конфигуратор: редовете с конфигурация остават обикновени редове */
  resolveDoorConfig?: DoorConfigResolver;
  /** версията на текста за съгласие, показан във формата */
  policyVersion: string;
  now?: () => Date;
  newId?: () => string;
}

export type CaptureResult =
  | { kind: "created"; inquiry: Inquiry }
  /** същият ключ вече е записан: връща се първият запис, втори не се прави */
  | { kind: "duplicate"; inquiry: Inquiry }
  | { kind: "invalid"; fields: FieldErrors }
  /** попълнено скрито поле: нищо не се пази */
  | { kind: "bot" }
  | { kind: "rate_limited"; retryAfterSec: number };

const preferred = (v: ValidSubmission): PreferredContact => (v.source === "callback" ? "phone" : v.phone && v.email ? "any" : v.phone ? "phone" : "email");

/** Без ключ от браузъра: еднакво съдържание дава еднакъв ключ, затова двойното изпращане пак е един запис */
function contentKey(v: ValidSubmission): string {
  const basis = JSON.stringify([v.source, v.phone, v.email, v.name, v.message, v.areaM2 ?? null, v.visualizer?.savedRoomId ?? null, v.items.map((i) => [i.code ?? i.variantId ?? i.name, i.surface ?? null, i.room ?? null, ...(i.config ? [i.config] : [])])]);
  // денят за посещение влиза в ключа само когато го има: ключовете на другите входове остават същите
  const withVisit = v.visitDate ? `${basis}|${v.visitDate}` : basis;
  return `auto-${createHash("sha256").update(withVisit).digest("hex").slice(0, 40)}`;
}

/** `strictDoors`: невалидна конфигурация спира цялото запитване (конфигураторът); иначе редът остава обикновен */
async function resolveItems(raw: RawItem[], deps: Pick<CaptureDeps, "resolveProduct" | "resolveDoorConfig">, strictDoors: boolean): Promise<InquiryItem[] | "badDoor"> {
  const out: InquiryItem[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const door = r.config && deps.resolveDoorConfig ? await deps.resolveDoorConfig(r.config) : null;
    if (r.config && !door && strictDoors) return "badDoor";
    // вратата от конфигуратора сочи варианта на колекцията си в каталога; името ѝ го прави сървърът от данните
    const ref = door ? { variantId: door.variantId } : { code: r.code, variantId: r.variantId };
    const found = ref.code || ref.variantId ? await deps.resolveProduct(ref) : null;
    const item: InquiryItem = found
      ? { productCode: found.code, ...(found.legacyElem ? { legacyElem: found.legacyElem } : {}), name: door ? door.name : found.name, verified: true }
      : { productCode: null, name: door ? door.name : r.name, verified: false };
    if (door) item.doorConfig = door.config;
    if (r.surface) item.surface = r.surface;
    if (r.room) item.room = r.room;
    const key = `${item.productCode ?? `?${item.name}`}|${item.surface ?? ""}|${item.room ?? ""}|${door?.config.share ?? ""}`;
    if (seen.has(key) || (!item.productCode && !item.name)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export type CheckResult =
  | { kind: "valid"; value: ValidSubmission }
  | { kind: "invalid"; fields: FieldErrors }
  | { kind: "bot" }
  | { kind: "rate_limited"; retryAfterSec: number };

/** Проверките преди записа: ограничение по адрес, скрито поле, полета. Важат и когато няма хранилище. */
export async function checkSubmission(body: unknown, ctx: { ip: string }, limiter: RateLimiter, now: Date = new Date()): Promise<CheckResult> {
  const rate = await limiter.hit(ctx.ip, now);
  if (!rate.ok) return { kind: "rate_limited", retryAfterSec: rate.retryAfterSec };
  if (isHoneypotFilled(body)) return { kind: "bot" };
  const parsed = validateSubmission(body, now);
  return parsed.ok ? { kind: "valid", value: parsed.value } : { kind: "invalid", fields: parsed.fields };
}

export async function captureInquiry(body: unknown, ctx: { ip: string }, deps: CaptureDeps): Promise<CaptureResult> {
  const now = (deps.now ?? (() => new Date()))();
  const checked = await checkSubmission(body, ctx, deps.limiter, now);
  if (checked.kind !== "valid") return checked;
  const v = checked.value;

  const items = await resolveItems(v.items, deps, v.source === "door_config");
  if (items === "badDoor" || (v.source === "door_config" && !items.some((item) => item.doorConfig))) return { kind: "invalid", fields: { doorConfig: "invalid" } };
  // квадратурата е за цялото запитване; на продукта се записва само когато той е един
  if (v.areaM2 !== undefined && items.length === 1) Object.assign(items[0], { quantity: v.areaM2, unit: "m2" as const });

  const at = now.toISOString();
  const bySurface: Partial<Record<Surface, string[]>> = {};
  for (const item of items) if (item.surface && item.productCode) (bySurface[item.surface] ??= []).push(item.productCode);

  const record: NewInquiry = {
    id: (deps.newId ?? randomUUID)(),
    createdAt: at,
    updatedAt: at,
    source: v.source,
    locale: "bg",
    sourcePage: v.sourcePage,
    pro: v.pro,
    customer: { name: v.name, phone: v.phone, email: v.email, preferredContact: preferred(v) },
    consent: { given: true, policyVersion: deps.policyVersion, timestamp: at },
    items,
    ...(v.areaM2 !== undefined ? { areaM2: v.areaM2 } : {}),
    ...(v.visualizer
      ? {
          visualizer: {
            savedRoomId: v.visualizer.savedRoomId,
            shareUrl: null,
            roomType: { id: v.visualizer.roomId, label: v.visualizer.roomLabel },
            productCodesBySurface: bySurface,
            picturesAttached: v.picturesAttached,
          },
        }
      : {}),
    ...(v.preferredTime ? { preferredTime: v.preferredTime } : {}),
    ...(v.visitDate ? { visitDate: v.visitDate } : {}),
    message: v.message,
    status: "new",
    statusHistory: [{ status: "new", at, actor: "site" }],
    agentRefs: {},
    idempotencyKey: v.idempotencyKey ?? contentKey(v),
  };

  const saved = await deps.store.create(record);
  return { kind: saved.created ? "created" : "duplicate", inquiry: saved.inquiry };
}
