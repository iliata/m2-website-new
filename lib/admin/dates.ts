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
