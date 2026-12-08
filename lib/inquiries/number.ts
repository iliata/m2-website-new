/**
 * Номерът на запитването, който вижда клиентът: `Z-2026-000123` (docs/plans/customer-trust-plan.md, етап А3).
 *
 * Кратък, чете се по телефона и е пореден в рамките на годината. Издава го САМО хранилището, при създаването на
 * записа и под същата ключалка (local-store.ts; в базата: последователност по година в същата транзакция), затова
 * два записа никога не получават един номер. Годината е по софийско време, както я вижда клиентът.
 *
 * Номерът не е таен и не дава достъп до нищо: с него клиентът само казва за кое запитване пита.
 */

/** Броячите по години, както ги пази хранилището: „2026“ → последният издаден пореден номер */
export type NumberCounters = Record<string, number>;

export const inquiryNumberPattern = /^Z-(\d{4})-(\d{6,})$/;

/** Годината на получаването по софийско време (31 декември в 23:30 по UTC е вече новата година в София) */
export function inquiryYear(createdAt: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia", year: "numeric" }).format(new Date(createdAt));
}

export const formatInquiryNumber = (year: string, seq: number) => `Z-${year}-${String(seq).padStart(6, "0")}`;

/** Издава следващия номер за годината на `createdAt` и мести брояча. Вика се само под ключалката на хранилището. */
export function issueInquiryNumber(counters: NumberCounters, createdAt: string): string {
  const year = inquiryYear(createdAt);
  const seq = (counters[year] ?? 0) + 1;
  counters[year] = seq;
  return formatInquiryNumber(year, seq);
}

/** Запис с вече издаден номер мести брояча нагоре, за да не се издаде същият номер втори път */
export function noteInquiryNumber(counters: NumberCounters, number: string): void {
  const m = inquiryNumberPattern.exec(number);
  if (m) counters[m[1]] = Math.max(counters[m[1]] ?? 0, Number(m[2]));
}
