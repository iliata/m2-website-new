/**
 * Правилата за промоциите (ADMIN_SPEC §4 „Цени и промоции“, §5 и §6.2). Чисти функции; сървърното действие ги вика
 * преди хранилището, а хранилището проверява застъпването още веднъж атомарно.
 *
 * - промоцията е за един вариант, намерен по точен код (водещите нули се пазят);
 * - вариантът трябва да има базова цена от източника; промо цената е под нея;
 * - начало и край са дати по софийско време, краят е включителен и не е преди началото, нито в миналото;
 * - периодите на един вариант не се застъпват.
 */
import { catalogAdminText as t } from "@/content/admin-catalog";
import { promoState, type SitePromotion } from "@/lib/catalog/site-fields";
import type { Series, Variant } from "@/lib/catalog/types";
import type { FieldErrors } from "./fields";
import type { PromotionRecord } from "./types";

export const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));

export interface PromoInput {
  code: string;
  price: string;
  startsOn: string;
  endsOn: string;
}

export type PromoDraft = Omit<PromotionRecord, "id" | "createdAt" | "createdBy" | "stoppedAt" | "stoppedBy">;

export type PromoOutcome = { ok: true; promotion: PromoDraft } | { ok: false; errors: FieldErrors };

/** „24,90“ или „24.90“ → 24.9; друго → NaN */
export function parsePrice(input: string): number {
  const s = input.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return Number.NaN;
  return Number.parseFloat(s);
}

export const overlaps = (a: Pick<SitePromotion, "startsOn" | "endsOn">, b: Pick<SitePromotion, "startsOn" | "endsOn">) =>
  a.startsOn <= b.endsOn && b.startsOn <= a.endsOn;

/** Вариантът с точно този код. Кодът се сравнява като текст: „00123“ не е „123“. */
export function variantByCode(all: Series[], code: string): { series: Series; variant: Variant } | null {
  const wanted = code.trim();
  if (!wanted) return null;
  for (const series of all) {
    const variant = series.variants.find((v) => v.code === wanted);
    if (variant) return { series, variant };
  }
  return null;
}

export function checkPromotion(input: PromoInput, all: Series[], existing: SitePromotion[], today: string): PromoOutcome {
  const e = t.promo.errors;
  const errors: FieldErrors = {};
  const found = variantByCode(all, input.code);
  if (!input.code.trim()) errors.code = e.codeRequired;
  else if (!found) errors.code = e.codeUnknown;
  else if (!found.variant.price) errors.code = e.noBasePrice;

  const price = parsePrice(input.price);
  if (!input.price.trim()) errors.price = e.priceRequired;
  else if (!Number.isFinite(price) || price <= 0) errors.price = e.priceInvalid;
  else if (found?.variant.price && price >= found.variant.price.amount) errors.price = e.priceNotLower;

  if (!isDay(input.startsOn)) errors.startsOn = e.dateRequired;
  if (!isDay(input.endsOn)) errors.endsOn = e.dateRequired;
  if (!errors.startsOn && !errors.endsOn) {
    if (input.endsOn < input.startsOn) errors.endsOn = e.endBeforeStart;
    else if (input.endsOn < today) errors.endsOn = e.endInPast;
  }
  if (found && !errors.startsOn && !errors.endsOn) {
    const clash = existing.find((p) => p.code === found.variant.code && promoState(p, today) !== "finished" && overlaps(p, input));
    if (clash) errors.startsOn = e.overlap(clash.startsOn, clash.endsOn);
  }
  if (Object.keys(errors).length || !found || !found.variant.price) return { ok: false, errors };
  const base = found.variant.price;
  return {
    ok: true,
    promotion: {
      code: found.variant.code,
      price,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      variantName: found.variant.name,
      baseAmount: base.amount,
      currency: base.currency,
      unit: base.unit ?? null,
    },
  };
}
