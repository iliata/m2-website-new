/** Датите на панела са по софийско време (спецификацията §5: Europe/Sofia). */

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia", year: "numeric", month: "2-digit", day: "2-digit" });
const showFmt = new Intl.DateTimeFormat("bg-BG", { timeZone: "Europe/Sofia", day: "numeric", month: "long", year: "numeric" });
const showTimeFmt = new Intl.DateTimeFormat("bg-BG", {
  timeZone: "Europe/Sofia",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** ГГГГ-ММ-ДД в София */
export function sofiaDay(at: Date | string): string {
  return dayFmt.format(typeof at === "string" ? new Date(at) : at);
}

export const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));

/** „7 дек 2026 г.“ */
export function showDay(day: string): string {
  return showFmt.format(new Date(`${day}T12:00:00Z`));
}

/** „7 дек, 14:05“ */
export function showTime(iso: string): string {
  return showTimeFmt.format(new Date(iso));
}

/** ден от седмицата за ГГГГ-ММ-ДД: 0 = неделя */
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** следващият работен ден след `day` (без събота и неделя; празниците идват с етап 4) */
export function nextWorkingDay(day: string): string {
  let d = addDays(day, 1);
  while (weekday(d) === 0 || weekday(d) === 6) d = addDays(d, 1);
  return d;
}

/**
 * Запитване без отговорник един работен ден излиза в червено (§6.1): срокът е същият час в следващия работен ден
 * (получено в петък в 15:00 → червено от понеделник в 15:00; в събота → от понеделник по същото време).
 */
export function isLateUnclaimed(createdAt: string, now: string): boolean {
  const day = sofiaDay(createdAt);
  const days = (Date.parse(`${nextWorkingDay(day)}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86_400_000;
  return Date.parse(now) > Date.parse(createdAt) + days * 86_400_000;
}
