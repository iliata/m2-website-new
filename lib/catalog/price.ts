/**
 * Как се показва цена навсякъде на сайта (решения 42, 50, 51; етап О3 в docs/plans/owner-decisions-plan.md).
 *
 * - Цената е с ДДС и винаги го казва: „24,90 €/м² с ДДС“.
 * - Мярката е точно тази от данните на продукта („м²“, „бр.“, „сет“, „л.м.“). Мярка по категория не се приема никога;
 *   без мярка в данните се показва само сумата.
 * - Без цена: „Цена при запитване“.
 * - Промоция има само когато данните имат и двете цени (нова и стара) в същата мярка и старата е по-висока.
 *   Отстъпка не се смята, ако я няма в данните.
 * - Цена с `from` (врата от конфигуратора: крило и стандартна каса в основния вариант) се показва с „от“ пред сумата.
 * - Наличност не се показва никога (решение 41): тук няма функция за нея.
 */
import { catalogText } from "@/content/catalog";
import type { Price, Variant } from "./types";

/** „24,90“ */
export const money = (n: number) => n.toLocaleString("bg-BG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** „24,90 €/м²“: сумата и мярката от данните, без думите за ДДС (за зачертаната стара цена до новата) */
export function amountText(p: Price): string {
  return `${p.from ? `${catalogText.priceFromWord} ` : ""}${money(p.amount)} €${p.unit ? `/${p.unit}` : ""}`;
}

/** „24,90 €/м² с ДДС“ */
export function priceText(p: Price): string {
  return `${amountText(p)} ${catalogText.vat}`;
}

/** „24,90 €/м² с ДДС“ или „Цена при запитване“ */
export function priceOrAsk(p: Price | null | undefined): string {
  return p ? priceText(p) : catalogText.priceOnRequest;
}

/** Истинска промоция: и двете цени са в данните, в една валута и мярка, и старата е по-висока */
export function promoOf(v: Pick<Variant, "price" | "oldPrice">): { price: Price; old: Price } | null {
  const { price, oldPrice } = v;
  if (!price || !oldPrice) return null;
  if (price.currency !== oldPrice.currency || (price.unit ?? "") !== (oldPrice.unit ?? "")) return null;
  return oldPrice.amount > price.amount ? { price, old: oldPrice } : null;
}

/** „−20%“ само от двете цени в данните */
export function promoPercent(v: Pick<Variant, "price" | "oldPrice">): number | null {
  const promo = promoOf(v);
  return promo ? Math.round((1 - promo.price.amount / promo.old.amount) * 100) : null;
}
