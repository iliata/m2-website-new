/**
 * „Моят проект“ (docs/plans/customer-trust-plan.md, етап Б1): продуктите на посетителя, подредени по стаи.
 * Чисти функции без React и без браузър: списъкът, групирането по стаи, връзката за споделяне и редовете за
 * запитването. Пазенето в браузъра е в lib/my-room.ts.
 *
 * Правила:
 * 1. Без регистрация и без сървър: проектът е в браузъра на посетителя.
 * 2. Връзката за споделяне носи САМО id на вариантите и стаите. Без име, телефон, имейл, картинки и цени.
 * 3. Без количества и без калкулатор. Цена тук няма: тя се вижда само на страницата на продукта.
 */
import { rooms, type RoomId } from "@/content/rooms";

/** Продукт в проекта. Името, кодът и снимката са запазени при добавянето, за да се вижда списъкът без мрежа. */
export interface ProjectItem {
  /** id на варианта в каталога (item-187) */
  variantId: string;
  name: string;
  colorName?: string | null;
  /** кодът на варианта; липсва при продукти, запазени преди „Моят проект“ (сървърът го намира по id) */
  code?: string;
  href: string;
  image?: string;
  /** стаята; липсва → „Още без стая“ */
  room?: RoomId;
  /**
   * само за врата от конфигуратора: текстът на конфигурацията (lib/doors/share.ts). Тогава `variantId` е
   * `door-<кратко id>`, а `href` отваря същата конфигурация. Сървърът я чете наново при запитване.
   */
  config?: string;
}

/** Текстът на конфигурация на врата: само знаците на адрес (както в lib/inquiries/validate.ts) */
const CONFIG = /^[A-Za-z0-9=&.%_-]{1,900}$/;
/** id на врата от конфигуратора: няма я в каталога, затова не влиза във връзката за споделяне на проекта */
const isDoorId = (variantId: string) => variantId.startsWith("door-");

/** Най-много продукти в един проект: колкото приема едно запитване (lib/inquiries/validate.ts, `limits.items`) */
export const MAX_PROJECT_ITEMS = 60;

/** id на стаите, които сайтът има (content/rooms.ts), в реда им */
export const projectRoomIds: readonly RoomId[] = rooms.map((room) => room.id);

export const isRoomId = (v: unknown): v is RoomId => typeof v === "string" && projectRoomIds.some((id) => id === v);

export const roomLabel = (id: RoomId): string => rooms.find((room) => room.id === id)!.label;

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Прочита запазеното от браузъра: всичко непознато се маха, повторенията също. Старите записи на „Моята стая“
 * (без стая и без код) остават и отиват в „Още без стая“.
 */
export function normalizeItems(raw: unknown): ProjectItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ProjectItem[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const variantId = str(o.variantId, 60);
    const config = isDoorId(variantId) && typeof o.config === "string" && CONFIG.test(o.config) ? o.config : "";
    // адресът на врата от конфигуратора носи цялата конфигурация и е по-дълъг от адрес на продукт
    const href = str(o.href, config ? 1000 : 300);
    if (!ID.test(variantId) || seen.has(variantId) || !/^\/(?!\/)/.test(href)) continue;
    seen.add(variantId);
    const colorName = str(o.colorName, 120);
    const code = str(o.code, 60);
    const image = str(o.image, 400);
    out.push({
      variantId,
      name: str(o.name, 200),
      ...(colorName ? { colorName } : {}),
      ...(code ? { code } : {}),
      href,
      ...(image ? { image } : {}),
      ...(isRoomId(o.room) ? { room: o.room } : {}),
      ...(config ? { config } : {}),
    });
    if (out.length >= MAX_PROJECT_ITEMS) break;
  }
  return out;
}

export type PutResult = { items: ProjectItem[]; change: "added" | "moved" | "same" | "full" };

/**
 * Слага продукта в стая: нов продукт се добавя най-отгоре, а вече добавеният се мести в новата стая (един продукт
 * стои в една стая). `room: undefined` → „Още без стая“.
 */
export function putItem(items: ProjectItem[], item: ProjectItem, room: RoomId | undefined): PutResult {
  const current = items.find((x) => x.variantId === item.variantId);
  if (current) {
    if (current.room === room) return { items, change: "same" };
    return { items: items.map((x) => (x.variantId === item.variantId ? withRoom(x, room) : x)), change: "moved" };
  }
  if (items.length >= MAX_PROJECT_ITEMS) return { items, change: "full" };
  return { items: [withRoom(item, room), ...items], change: "added" };
}

function withRoom(item: ProjectItem, room: RoomId | undefined): ProjectItem {
  const { room: _old, ...rest } = item;
  void _old;
  return room ? { ...rest, room } : rest;
}

export const removeItem = (items: ProjectItem[], variantId: string): ProjectItem[] => items.filter((x) => x.variantId !== variantId);

export interface RoomGroup<T> {
  /** null → „Още без стая“ */
  room: RoomId | null;
  items: T[];
}

/** Групите по стаи в реда на сайта; празните стаи ги няма; „Още без стая“ е последна */
export function groupByRoom<T extends { room?: string | null }>(items: T[]): RoomGroup<T>[] {
  const groups: RoomGroup<T>[] = [];
  for (const id of projectRoomIds) {
    const inRoom = items.filter((item) => item.room === id);
    if (inRoom.length) groups.push({ room: id, items: inRoom });
  }
  const rest = items.filter((item) => !isRoomId(item.room));
  if (rest.length) groups.push({ room: null, items: rest });
  return groups;
}

/* ───────── връзката за споделяне ───────── */

/** Един ред от връзката: само id на варианта и стаята */
export interface SharedRef {
  variantId: string;
  room: RoomId | null;
}

/** Името на параметъра в адреса: `/moyata-staya?spisak=hol.item-187.item-9~kuhnya.item-3` */
export const SHARE_PARAM = "spisak";
/** групата „Още без стая“ във връзката */
const NO_ROOM = "x";

/**
 * Проектът като текст за адреса: стаите са разделени с „~“, вътре с точки: стаята и после id на вариантите.
 * Само букви, цифри, „-“, „_“, „.“ и „~“, затова не се кодира допълнително. Празен проект → празен текст.
 */
export function encodeShare(items: Pick<ProjectItem, "variantId" | "room">[]): string {
  return groupByRoom(items.filter((item) => ID.test(item.variantId) && !isDoorId(item.variantId)))
    .map((group) => [group.room ?? NO_ROOM, ...group.items.map((item) => item.variantId)].join("."))
    .join("~");
}

/** Обратното: непозната стая отива в „Още без стая“, невалидните id и повторенията се махат */
export function decodeShare(text: unknown): SharedRef[] {
  if (typeof text !== "string" || text.length > 6000) return [];
  const out: SharedRef[] = [];
  const seen = new Set<string>();
  for (const part of text.split("~")) {
    const [roomRaw, ...ids] = part.split(".");
    const room = isRoomId(roomRaw) ? roomRaw : null;
    for (const variantId of ids) {
      if (!ID.test(variantId) || seen.has(variantId)) continue;
      seen.add(variantId);
      out.push({ variantId, room });
      if (out.length >= MAX_PROJECT_ITEMS) return out;
    }
  }
  return out;
}

/** Адресът за споделяне или за изгледа за шоурума; само път и параметър, без домейн */
export function shareHref(items: Pick<ProjectItem, "variantId" | "room">[], base: "/moyata-staya" | "/moyata-staya/pechat" = "/moyata-staya"): string {
  return `${base}?${SHARE_PARAM}=${encodeShare(items)}`;
}

/* ───────── запитването ───────── */

/** Ред за формата на запитването (components/InquiryFields.tsx, `FormProduct`): без цена и без количество */
export interface ProjectInquiryProduct {
  name: string;
  variantId: string;
  code?: string;
  href: string;
  room?: RoomId;
  /** врата от конфигуратора: сървърът чете конфигурацията наново */
  config?: string;
}

/** Всички продукти от проекта като редове на едно запитване, подредени по стаи */
export function inquiryProducts(items: ProjectItem[]): ProjectInquiryProduct[] {
  return groupByRoom(items).flatMap((group) =>
    group.items.map((item) => ({
      name: [item.name, item.colorName].filter(Boolean).join(", "),
      variantId: item.variantId,
      ...(item.code ? { code: item.code } : {}),
      href: item.href,
      ...(group.room ? { room: group.room } : {}),
      ...(item.config ? { config: item.config } : {}),
    })),
  );
}
