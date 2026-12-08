/**
 * Работното време (спецификацията §5): седмичен график и изключения за конкретни дати, които заменят графика за
 * този ден. Чисти функции без часовник: „сега“ се подава отвън, затова едно и също смятане ползват браузърът
 * (статусът „Отворено сега“), панелът („Какво вижда клиентът на тази дата и час?“) и тестовете.
 * Всички дати и часове са по софийско време (Europe/Sofia).
 */
import type { DateException, DayHours, Week } from "./types";

export const SHORT_DAYS = ["Нд", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"] as const;
export const LONG_DAYS = ["Неделя", "Понеделник", "Вторник", "Сряда", "Четвъртък", "Петък", "Събота"] as const;
/** редът на седмицата на сайта: от понеделник до неделя */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const isTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/* ───────────────────────── Редовете за показване ───────────────────────── */

export interface HoursRow {
  days: string;
  time: string;
}

const sameHours = (a: DayHours | null, b: DayHours | null) => (!a && !b) || (!!a && !!b && a.open === b.open && a.close === b.close);
const span = (h: DayHours) => `${h.open}–${h.close}`;

/** Кратко, за картите и таблицата („Пн–Пт 09:00–18:30“, „Нд почивен ден“): поредни дни с еднакви часове заедно */
export function weekRows(week: Week, closedText: string): HoursRow[] {
  const rows: HoursRow[] = [];
  let start = 0;
  for (let i = 1; i <= WEEK_ORDER.length; i++) {
    if (i < WEEK_ORDER.length && sameHours(week[WEEK_ORDER[i]], week[WEEK_ORDER[start]])) continue;
    const first = WEEK_ORDER[start];
    const last = WEEK_ORDER[i - 1];
    const h = week[first];
    rows.push({ days: first === last ? SHORT_DAYS[first] : `${SHORT_DAYS[first]}–${SHORT_DAYS[last]}`, time: h ? span(h) : closedText });
    start = i;
  }
  return rows;
}

/**
 * Дълго, за „Контакти“ („Понеделник–Петък: 09:00–18:00“): работните дни с еднакви часове заедно, почивните един по
 * един („Събота: Почивен ден“), а ако `showClosed` е изключено, почивните не се изписват.
 */
export function longRows(week: Week, closedText: string, showClosed: boolean): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < WEEK_ORDER.length) {
    const d = WEEK_ORDER[i];
    const h = week[d];
    if (!h) {
      if (showClosed) out.push(`${LONG_DAYS[d]}: ${closedText}`);
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < WEEK_ORDER.length && sameHours(week[WEEK_ORDER[j + 1]], h)) j++;
    const last = WEEK_ORDER[j];
    out.push(`${d === last ? LONG_DAYS[d] : `${LONG_DAYS[d]}–${LONG_DAYS[last]}`}: ${span(h)}`);
    i = j + 1;
  }
  return out;
}

/** „Пн–Пт“ → [1, 2, 3, 4, 5]; редовете, както ги вижда браузърът */
export function daysOf(label: string): number[] {
  const [a, b] = label.split("–").map((d) => (SHORT_DAYS as readonly string[]).indexOf(d.trim()));
  if (a < 0) return [];
  const out: number[] = [];
  for (let d = a, guard = 0; guard < 7; d = (d + 1) % 7, guard++) {
    out.push(d);
    if (d === (b < 0 || b === undefined ? a : b)) break;
  }
  return out;
}

/** Обратното на `weekRows`: седмицата от показаните редове (браузърът получава само тях) */
export function weekFromRows(rows: readonly HoursRow[]): Week {
  const week: Week = Array(7).fill(null);
  for (const row of rows) {
    const m = /^(\d{1,2}:\d{2})–(\d{1,2}:\d{2})$/.exec(row.time);
    for (const d of daysOf(row.days)) week[d] = m ? { open: m[1], close: m[2] } : null;
  }
  return week;
}

/* ───────────────────────── Дати по софийско време ───────────────────────── */

const sofiaParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Sofia",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export interface SofiaMoment {
  /** ГГГГ-ММ-ДД */
  date: string;
  /** 0 = неделя */
  day: number;
  /** минути от полунощ */
  min: number;
}

export const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function sofiaMoment(at: Date): SofiaMoment {
  const parts = sofiaParts.formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, day: weekdayOf(date), min: (Number(get("hour")) % 24) * 60 + Number(get("minute")) };
}

const localMs = (date: string, min: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) + min * 60_000;
};

/** Дата и час по софийско време („2026-12-24“, „10:30“) → ISO (UTC), като часа на излизане на статия */
export function sofiaIso(date: string, time: string): string {
  const want = localMs(date, minutes(time));
  let t = want;
  // две стъпки стигат и около смяната на часа
  for (let i = 0; i < 2; i++) {
    const s = sofiaMoment(new Date(t));
    t -= localMs(s.date, s.min) - want;
  }
  return new Date(t).toISOString();
}

/** ISO → дата и час по софийско време, за полетата в панела */
export function sofiaLocal(iso: string): { date: string; time: string } {
  const s = sofiaMoment(new Date(iso));
  return { date: s.date, time: `${String(Math.floor(s.min / 60)).padStart(2, "0")}:${String(s.min % 60).padStart(2, "0")}` };
}

/** Момент по дата и час, въведени в панела („2026-12-24“, „10:30“) */
export const momentOf = (date: string, time: string): SofiaMoment => ({ date, day: weekdayOf(date), min: minutes(time) });

/* ───────────────────────── Статусът „Отворено сега“ ───────────────────────── */

export interface StatusLabels {
  open: string;
  until: string;
  closed: string;
  opens: string;
  at: string;
  today: string;
  tomorrow: string;
  days: readonly string[];
}

export type ExceptionLike = Pick<DateException, "date" | "closed" | "open" | "close">;

/** Часовете за дата: изключението заменя седмичния график за този ден */
export function hoursOn(week: Week, exceptions: readonly ExceptionLike[], date: string): DayHours | null {
  const ex = exceptions.find((e) => e.date === date);
  if (ex) return ex.closed || !ex.open || !ex.close ? null : { open: ex.open, close: ex.close };
  return week[weekdayOf(date)] ?? null;
}

export interface OpenStatus {
  open: boolean;
  text: string;
  /** изключение ли решава за днес */
  exception: boolean;
}

/**
 * „Отворено сега · до 18:30“ или „Сега е затворено · отваря утре в 09:00“. Търси до седмица напред; изключенията
 * важат и за следващите дни (празник утре → „отваря в понеделник“).
 */
export function openStatus(week: Week, exceptions: readonly ExceptionLike[], now: SofiaMoment, labels: StatusLabels): OpenStatus | null {
  const today = hoursOn(week, exceptions, now.date);
  const exception = exceptions.some((e) => e.date === now.date);
  if (today && now.min >= minutes(today.open) && now.min < minutes(today.close)) {
    return { open: true, text: `${labels.open} · ${labels.until} ${today.close}`, exception };
  }
  for (let step = today && now.min < minutes(today.open) ? 0 : 1; step <= 7; step++) {
    const date = addDays(now.date, step);
    const next = hoursOn(week, exceptions, date);
    if (!next) continue;
    const when = step === 0 ? labels.today : step === 1 ? labels.tomorrow : labels.days[weekdayOf(date)];
    return { open: false, text: `${labels.closed} · ${labels.opens} ${when} ${labels.at} ${next.open}`, exception };
  }
  return null;
}

/** Изключенията от днес до `days` дни напред, по дата */
export function upcomingExceptions<T extends ExceptionLike>(exceptions: readonly T[], today: string, days: number): T[] {
  const last = addDays(today, days);
  return exceptions.filter((e) => e.date >= today && e.date <= last).sort((a, b) => a.date.localeCompare(b.date));
}

const dayMonth = new Intl.DateTimeFormat("bg-BG", { day: "numeric", month: "long", timeZone: "UTC" });
/** „24 декември“ */
export const showDate = (date: string) => dayMonth.format(new Date(`${date}T12:00:00Z`));

/** Ред за изключение: „24 декември“ → „почивен ден“ или „10:00–14:00“ */
export function exceptionRow(e: ExceptionLike, closedText: string): HoursRow {
  return { days: showDate(e.date), time: e.closed || !e.open || !e.close ? closedText : `${e.open}–${e.close}` };
}
