/**
 * Кое хранилище, кой ограничител и кой каталог ползва приемането на запитвания на работещия сайт.
 *
 * Хранилището: сега само файлът за разработка (local-store.ts), и то само при разработка и тестове. В продукционна
 * сборка НЯМА хранилище (`null`), докато не се реши къде е базата (спецификацията, D6): тогава `/api/zapitvane`
 * прави каквото правеше и досега (lib/inquiry.ts), а тук се връща изпълнението за базата.
 */
import "server-only";
import { catalog } from "@/lib/catalog";
import { CONSENT_POLICY_VERSION } from "@/content/inquiry";
import type { CaptureDeps, ProductResolver, ResolvedProduct } from "./capture";
import { createLocalInquiryStore } from "./local-store";
import { createMemoryRateLimiter, type RateLimiter } from "./rate-limit";
import type { InquiryStore } from "./store";

let local: InquiryStore | undefined;

export function getInquiryStore(): InquiryStore | null {
  if (process.env.NODE_ENV === "production") return null;
  return (local ??= createLocalInquiryStore());
}

// в паметта на процеса: стига за разработка и за един сървър (rate-limit.ts)
const limiter: RateLimiter = createMemoryRateLimiter();

/** id от стария сайт: от стария адрес на варианта (`/bg/item/<elem>/…`), само ако данните го носят */
const legacyElemOf = (sourceUrl?: string) => /\/bg\/item\/(\d+)\//.exec(sourceUrl ?? "")?.[1];

interface Index {
  at: number;
  byCode: Map<string, ResolvedProduct>;
  byId: Map<string, ResolvedProduct>;
}
let index: Promise<Index> | undefined;
const INDEX_TTL_MS = 5 * 60_000;

async function buildIndex(): Promise<Index> {
  const byCode = new Map<string, ResolvedProduct>();
  const byId = new Map<string, ResolvedProduct>();
  // само през CatalogSource (правило 9); цената не се чете
  for (const series of await catalog.listSeries()) {
    for (const variant of series.variants) {
      const elem = legacyElemOf(variant.sourceUrl);
      const product: ResolvedProduct = { code: variant.code, name: variant.name, ...(elem ? { legacyElem: elem } : {}) };
      // кодът е текст: сравнява се точно, с водещите нули
      if (variant.code && !byCode.has(variant.code)) byCode.set(variant.code, product);
      byId.set(variant.id, product);
    }
  }
  return { at: Date.now(), byCode, byId };
}

export const resolveCatalogProduct: ProductResolver = async ({ code, variantId }) => {
  let current = await (index ??= buildIndex());
  if (Date.now() - current.at > INDEX_TTL_MS) current = await (index = buildIndex());
  return (variantId ? current.byId.get(variantId) : undefined) ?? (code ? current.byCode.get(code) : undefined) ?? null;
};

/** Зависимостите на `captureInquiry` за работещия сайт; null → няма хранилище (продукционна сборка) */
export function captureDeps(): CaptureDeps | null {
  const store = getInquiryStore();
  return store ? { store, limiter, resolveProduct: resolveCatalogProduct, policyVersion: CONSENT_POLICY_VERSION } : null;
}

/** Ограничителят важи и без хранилище */
export const inquiryLimiter = limiter;
