/**
 * Проверката на това, което идва от браузъра (сървърна; в хранилището няма библиотека за схеми, затова е на ръка,
 * както `parseInquiry` в lib/inquiry.ts). Връща или чист запис за `captureInquiry`, или грешки по полета.
 *
 * Чете само изброените тук полета. Всичко друго в тялото (включително „price“ на продуктите от „Моята стая“) се
 * пропуска и не стига до хранилището.
 */
import { sofiaMoment } from "@/lib/content/hours";
import { isRoomId } from "@/lib/project/state";
import { surfaces, type Surface } from "@/lib/visualizer/studio-types";
import { normalizePhone } from "./phone";
import { callbackTimes, inquirySources, type CallbackTime, type InquirySource } from "./types";

/** Скритото поле срещу роботи: същото име като HONEYPOT в lib/inquiry.ts */
export const HONEYPOT_FIELD = "website";

export const limits = {
  name: 120,
  phone: 40,
  email: 160,
  message: 4000,
  area: 20,
  /** м² в едно запитване: над това е грешка при писане */
  areaMax: 100_000,
  items: 60,
  itemName: 200,
  itemCode: 60,
  page: 300,
  roomLabel: 80,
  pictures: 6,
  pictureBytes: 1_500_000,
  /** текстът на конфигурация на врата (lib/doors/share.ts, `SHARE_MAX`) */
  doorConfig: 900,
} as const;

export type InquiryField = "source" | "contact" | "name" | "phone" | "email" | "area" | "message" | "consent" | "pictures" | "visualizer" | "preferredTime" | "idempotencyKey" | "products" | "visitDate" | "doorConfig";
export type FieldErrorCode = "required" | "invalid" | "tooLong" | "tooBig";
export type FieldErrors = Partial<Record<InquiryField, FieldErrorCode>>;

/** Продукт, както го праща браузърът: още не е сверен с каталога */
export interface RawItem {
  name: string;
  code?: string;
  /** id на варианта (item-187): „Моята стая“ пази него, не кода */
  variantId?: string;
  surface?: Surface;
  /** само за „Моят проект“: id на стаята (content/rooms.ts) */
  room?: string;
  /** само за конфигуратора на врати и „Моят проект“: текстът на конфигурацията (lib/doors/share.ts); още не е проверен */
  config?: string;
}

export interface ValidSubmission {
  source: InquirySource;
  sourcePage: string;
  pro: boolean;
  name: string;
  phone: string;
  email: string;
  message: string;
  areaM2?: number;
  items: RawItem[];
  visualizer?: { savedRoomId: string; roomId: string | null; roomLabel: string };
  /** само за „Обадете ми се“ */
  preferredTime?: CallbackTime;
  /** само за „Проверете мостра“: ГГГГ-ММ-ДД */
  visitDate?: string;
  picturesAttached: number;
  /** null → сървърът смята ключ от съдържанието (capture.ts) */
  idempotencyKey: string | null;
}

export type ValidationResult = { ok: true; value: ValidSubmission } | { ok: false; fields: FieldErrors };

const JPEG = "data:image/jpeg;base64,";
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Попълнено ли е скритото поле: човек не го вижда */
export function isHoneypotFilled(body: unknown): boolean {
  return isRecord(body) && typeof body[HONEYPOT_FIELD] === "string" && body[HONEYPOT_FIELD].trim() !== "";
}

function isJpeg(dataUrl: string): boolean {
  const head = Buffer.from(dataUrl.slice(JPEG.length, JPEG.length + 4), "base64");
  return head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

function pictureError(pictures: unknown[]): FieldErrorCode | null {
  if (pictures.length > limits.pictures) return "tooBig";
  for (const p of pictures) {
    if (typeof p !== "string" || !p.startsWith(JPEG) || !isJpeg(p)) return "invalid";
    if (((p.length - JPEG.length) * 3) / 4 > limits.pictureBytes) return "tooBig";
  }
  return null;
}

function parseArea(raw: string): number | null | "invalid" {
  if (!raw) return null;
  const m = /^(\d{1,6})(?:[.,](\d{1,2}))?\s*(?:м2|м²|m2|m²|кв\.?\s*м\.?)?$/iu.exec(raw);
  if (!m) return "invalid";
  const n = Number(`${m[1]}.${m[2] ?? "0"}`);
  return n > 0 && n <= limits.areaMax ? n : "invalid";
}

/** Най-далечният ден за посещение, който се приема: една година напред */
export const VISIT_DAYS_AHEAD = 366;

/**
 * Денят за посещение от „Проверете мостра“: празно → няма; иначе истинска дата от днес (софийско време) до година
 * напред. `today` е ГГГГ-ММ-ДД.
 */
export function readVisitDate(raw: string, today: string): string | null | "invalid" {
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "invalid";
  const at = Date.parse(`${raw}T00:00:00Z`);
  if (Number.isNaN(at) || new Date(at).toISOString().slice(0, 10) !== raw) return "invalid";
  const from = Date.parse(`${today}T00:00:00Z`);
  return at < from || at > from + VISIT_DAYS_AHEAD * 86_400_000 ? "invalid" : raw;
}

export function validateSubmission(body: unknown, now: Date = new Date()): ValidationResult {
  if (!isRecord(body)) return { ok: false, fields: { source: "invalid" } };
  const fields: FieldErrors = {};

  const source = inquirySources.find((s) => s === body.source);
  if (!source) fields.source = "invalid";
  // „Обадете ми се“: име и телефон са задължителни; имейл, съобщение, квадратура и картинки не се четат
  const callback = source === "callback";

  const name = text(body.name);
  if (name.length > limits.name) fields.name = "tooLong";
  else if (callback && !name) fields.name = "required";

  const phoneRaw = text(body.phone);
  const emailRaw = callback ? "" : text(body.email).toLowerCase();
  let phone = "";
  if (phoneRaw.length > limits.phone) fields.phone = "tooLong";
  else {
    const p = normalizePhone(phoneRaw);
    if (p.ok) phone = p.phone;
    else fields.phone = "invalid";
  }
  if (emailRaw.length > limits.email) fields.email = "tooLong";
  else if (emailRaw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) fields.email = "invalid";
  if (callback) {
    if (!phoneRaw) fields.phone = "required";
  } else if (!phoneRaw && !emailRaw) fields.contact = "required";

  const message = callback ? "" : text(body.message);
  if (message.length > limits.message) fields.message = "tooLong";

  let preferredTime: CallbackTime | undefined;
  if (callback && text(body.preferredTime)) {
    preferredTime = callbackTimes.find((v) => v === body.preferredTime);
    if (!preferredTime) fields.preferredTime = "invalid";
  }

  const areaRaw = callback ? "" : text(body.area);
  const area = areaRaw.length > limits.area ? "invalid" : parseArea(areaRaw);
  if (area === "invalid") fields.area = "invalid";

  if (body.consent !== true) fields.consent = "required";

  const pictures = !callback && Array.isArray(body.pictures) ? body.pictures : [];
  const badPicture = pictureError(pictures);
  if (badPicture) fields.pictures = badPicture;

  // „Обадете ми се“ носи най-много един продукт: този, от чиято страница е заявката
  const items: RawItem[] = (Array.isArray(body.products) ? body.products : []).slice(0, callback ? 1 : limits.items).flatMap((p) => {
    if (!isRecord(p)) return [];
    const itemName = text(p.name).slice(0, limits.itemName);
    const code = text(p.code).slice(0, limits.itemCode);
    const variantId = text(p.variantId).slice(0, limits.itemCode);
    // конфигурацията на врата: само знаците на адрес; смисълът ѝ се проверява срещу данните в capture.ts
    const configRaw = source === "door_config" || source === "project" ? text(p.config) : "";
    const config = configRaw.length <= limits.doorConfig && /^[A-Za-z0-9=&.%_-]+$/.test(configRaw) ? configRaw : "";
    if (!itemName && !code && !variantId && !config) return [];
    const surface = surfaces.find((s) => s === p.surface);
    // стаята се чете само за „Моят проект“ и само ако е от стаите на сайта; непозната стая се пропуска
    const room = source === "project" && isRoomId(p.room) ? p.room : undefined;
    return [{ name: itemName, ...(code ? { code } : {}), ...(variantId ? { variantId } : {}), ...(surface ? { surface } : {}), ...(room ? { room } : {}), ...(config ? { config } : {}) }];
  });
  // конфигураторът на врати: точно това е запитването, без конфигурация няма какво да се запише
  if (source === "door_config" && !items.some((item) => item.config)) fields.doorConfig = "required";

  // „Проверете мостра“: поне един продукт и по желание денят на посещението
  let visitDate: string | undefined;
  if (source === "sample_check") {
    if (!items.length) fields.products = "required";
    const raw = text(body.visitDate);
    const read = raw.length > 10 ? "invalid" : readVisitDate(raw, sofiaMoment(now).date);
    if (read === "invalid") fields.visitDate = "invalid";
    else if (read) visitDate = read;
  }

  let visualizer: ValidSubmission["visualizer"];
  if (isRecord(body.visualizer)) {
    const savedRoomId = text(body.visualizer.savedRoomId);
    const roomId = text(body.visualizer.roomId);
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(savedRoomId) || (roomId && !/^[A-Za-z0-9_-]{1,64}$/.test(roomId))) fields.visualizer = "invalid";
    else visualizer = { savedRoomId, roomId: roomId || null, roomLabel: text(body.visualizer.roomLabel).slice(0, limits.roomLabel) };
  } else if (source === "visualizer_room") fields.visualizer = "required";

  let idempotencyKey: string | null = null;
  if (body.idempotencyKey !== undefined && body.idempotencyKey !== null && body.idempotencyKey !== "") {
    const key = text(body.idempotencyKey);
    if (/^[A-Za-z0-9_-]{16,80}$/.test(key)) idempotencyKey = key;
    else fields.idempotencyKey = "invalid";
  }

  const pageRaw = text(body.page).slice(0, limits.page);
  // само път в сайта; всичко друго (чужд адрес, javascript:) се маха
  const sourcePage = /^\/(?!\/)/.test(pageRaw) ? pageRaw : "";

  if (Object.keys(fields).length || !source) return { ok: false, fields };
  return {
    ok: true,
    value: {
      source,
      sourcePage,
      pro: body.pro === true,
      name,
      phone,
      email: emailRaw,
      message,
      ...(typeof area === "number" ? { areaM2: area } : {}),
      items,
      // блокът за стаята се пази само за запитване от стая
      ...(visualizer && source === "visualizer_room" ? { visualizer } : {}),
      ...(preferredTime ? { preferredTime } : {}),
      ...(visitDate ? { visitDate } : {}),
      picturesAttached: pictures.length,
      idempotencyKey,
    },
  };
}
