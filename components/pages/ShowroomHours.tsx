"use client";

/**
 * Работното време с отбелязан днешен ден и ред „Отворено сега · до 18:30“. Часовете идват от content/site.ts;
 * часът се смята по софийско време. Преди зареждането се вижда само таблицата (без мигане и без грешен статус).
 */
import { useEffect, useState } from "react";

type Hours = readonly { days: string; time: string }[];
interface Labels { open: string; until: string; closed: string; opens: string; at: string; today: string; tomorrow: string; days: readonly string[] }
type Day = { from: number; to: number; text: [string, string] } | null;

const DAY: Record<string, number> = { "Нд": 0, "Пн": 1, "Вт": 2, "Ср": 3, "Чт": 4, "Пт": 5, "Сб": 6 };
const minutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

/** „Пн–Пт“ → [1, 2, 3, 4, 5] */
function daysOf(label: string): number[] {
  const [a, b] = label.split("–").map((d) => DAY[d.trim()]);
  if (a === undefined) return [];
  const out: number[] = [];
  for (let d = a, guard = 0; guard < 7; d = (d + 1) % 7, guard++) { out.push(d); if (d === (b ?? a)) break; }
  return out;
}

/** За всеки ден от седмицата: от–до в минути, или null за почивен ден. */
function plan(hours: Hours): Day[] {
  const week: Day[] = Array(7).fill(null);
  for (const row of hours) {
    const span = /^(\d{1,2}:\d{2})–(\d{1,2}:\d{2})$/.exec(row.time);
    for (const d of daysOf(row.days)) week[d] = span ? { from: minutes(span[1]), to: minutes(span[2]), text: [span[1], span[2]] } : null;
  }
  return week;
}

export function ShowroomHours({ hours, labels, todayLabel }: { hours: Hours; labels: Labels; todayLabel: string }) {
  const [now, setNow] = useState<{ day: number; min: number } | null>(null);
  useEffect(() => {
    const read = () => {
      const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Sofia", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
      const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
      const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
      setNow({ day, min: (Number(get("hour")) % 24) * 60 + Number(get("minute")) });
    };
    read();
    const timer = setInterval(read, 60_000);
    return () => clearInterval(timer);
  }, []);

  const week = plan(hours);
  let status: { open: boolean; text: string } | null = null;
  if (now) {
    const today = week[now.day];
    if (today && now.min >= today.from && now.min < today.to) status = { open: true, text: `${labels.open} · ${labels.until} ${today.text[1]}` };
    else {
      for (let step = today && now.min < today.from ? 0 : 1; step <= 7; step++) {
        const next = week[(now.day + step) % 7];
        if (!next) continue;
        const when = step === 0 ? labels.today : step === 1 ? labels.tomorrow : labels.days[(now.day + step) % 7];
        status = { open: false, text: `${labels.closed} · ${labels.opens} ${when} ${labels.at} ${next.text[0]}` };
        break;
      }
    }
  }
  const todayRow = now ? hours.findIndex((row) => daysOf(row.days).includes(now.day)) : -1;

  return (
    <>
      <p className="sr-status" data-open={status ? String(status.open) : undefined} aria-live="polite">
        <span className="sr-dot" aria-hidden="true" />{status?.text ?? " "}
      </p>
      <dl className="sr-hours">
        {hours.map((h, i) => (
          <div key={h.days} data-today={i === todayRow || undefined}>
            <dt>{h.days}{i === todayRow && <small>{todayLabel}</small>}</dt>
            <dd>{h.time}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
