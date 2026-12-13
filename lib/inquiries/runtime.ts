/**
 * Кое хранилище, кой ограничител и кой каталог ползва приемането на запитвания на работещия сайт.
 *
 * Хранилището: на Cloudflare, когато има връзка с базата D1 (`DB`, lib/storage/d1.ts), е d1-store.ts. Без нея е
 * файлът за разработка (local-store.ts), и то само при разработка и тестове; в продукционна сборка без база НЯМА
 * хранилище (`null`) и `/api/zapitvane` прави каквото правеше и досега (lib/inquiry.ts).
 *
 * Ограничителят: с D1 е в базата (общ за всички екземпляри на сайта), без нея е в паметта на процеса. Връзката с
 * D1 се търси при всяко извикване, не при зареждането на файла.
 */
import "server-only";
import { catalog } from "@/lib/catalog";
import { CONSENT_POLICY_VERSION } from "@/content/inquiry";
import { d1FromEnv } from "@/lib/storage/d1";
import { createD1RateLimiter } from "@/lib/storage/d1-rate-limit";
import { resolveDoorShare } from "@/lib/doors/inquiry";
import { loadDoorDataset, showDoorPrices } from "@/lib/doors/source";
import type { CaptureDeps, DoorConfigResolver, ProductResolver } from "./capture";
import { createD1InquiryStore } from "./d1-store";
import { createLocalInquiryStore } from "./local-store";
import { createMemoryRateLimiter, defaultRate, type RateLimiter } from "./rate-limit";
import type { InquiryStore } from "./store";

let local: InquiryStore | undefined;

export function getInquiryStore(): InquiryStore | null {
  const db = d1FromEnv();
  if (db) return createD1InquiryStore(db);
  if (process.env.NODE_ENV === "production") return null;
  return (local ??= createLocalInquiryStore());
}

// в паметта на процеса: стига за разработка и за един сървър (rate-limit.ts)
const memoryLimiter = createMemoryRateLimiter();
const limiter: RateLimiter = {
  hit(key, now) {
    const db = d1FromEnv();
    return (db ? createD1RateLimiter(db, { scope: "form", ...defaultRate }) : memoryLimiter).hit(key, now);
  },
};

/** id от стария сайт: от стария адрес на варианта (`/bg/item/<elem>/…`), само ако данните го носят */
const legacyElemOf = (sourceUrl?: string) => /\/bg\/item\/(\d+)\//.exec(sourceUrl ?? "")?.[1];

/** Само през CatalogSource (правило 9): по id на варианта, иначе по точния код (текст, с водещите нули). Цената не се чете. */
export const resolveCatalogProduct: ProductResolver = async ({ code, variantId }) => {
  // двете четения зареждат само парчето с този вариант, не целия каталог (lib/catalog/shards.ts)
  const found = (variantId ? await catalog.getVariant(variantId) : null) ?? (code ? await catalog.findByCode(code) : null);
  if (!found) return null;
  const elem = legacyElemOf(found.variant.sourceUrl);
  return { code: found.variant.code, name: found.variant.name, ...(elem ? { legacyElem: elem } : {}) };
};

/** Конфигурацията на врата се чете наново срещу данните на конфигуратора: от браузъра идва само текстът ѝ */
export const resolveDoorConfig: DoorConfigResolver = async (share) => resolveDoorShare(await loadDoorDataset(), share, showDoorPrices());

/** Зависимостите на `captureInquiry` за работещия сайт; null → няма хранилище (продукционна сборка) */
export function captureDeps(): CaptureDeps | null {
  const store = getInquiryStore();
  return store ? { store, limiter, resolveProduct: resolveCatalogProduct, resolveDoorConfig, policyVersion: CONSENT_POLICY_VERSION } : null;
}

/** Ограничителят важи и без хранилище */
export const inquiryLimiter = limiter;
