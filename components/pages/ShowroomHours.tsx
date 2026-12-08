"use client";

/**
 * Работното време с отбелязан днешен ден и ред „Отворено сега · до 18:30“. Часовете и изключенията за дати идват
 * от обекта „Шоурум“ в панела (lib/content); статусът се смята по софийско време със същата функция като в панела
 * (lib/content/hours.ts). Изключение за дата заменя седмичния график за този ден. Преди зареждането се вижда само
 * таблицата (без мигане и без грешен статус).
 */
import { useEffect, useState } from "react";
import { hoursText } from "@/content/site-content";
import { daysOf, exceptionRow, openStatus, sofiaMoment, upcomingExceptions, weekFromRows, type ExceptionLike, type SofiaMoment, type StatusLabels } from "@/lib/content/hours";

type Hours = readonly { days: string; time: string }[];

export function ShowroomHours({ hours, labels, todayLabel, exceptions }: { hours: Hours; labels: StatusLabels; todayLabel: string; exceptions?: ExceptionLike[] }) {
  const [now, setNow] = useState<SofiaMoment | null>(null);
  useEffect(() => {
    const read = () => setNow(sofiaMoment(new Date()));
    read();
    const timer = setInterval(read, 60_000);
    return () => clearInterval(timer);
  }, []);

  const status = now ? openStatus(weekFromRows(hours), exceptions ?? [], now, labels) : null;
  // изключенията за следващата седмица се виждат под графика; днешното е отбелязано вместо редовния ден
  const extra = now && exceptions ? upcomingExceptions(exceptions, now.date, 7) : [];
  const exceptionToday = !!now && extra.some((e) => e.date === now.date);
  const todayRow = now && !exceptionToday ? hours.findIndex((row) => daysOf(row.days).includes(now.day)) : -1;

  return (
    <>
      <p className="sr-status" data-open={status ? String(status.open) : undefined} aria-live="polite">
        <span className="sr-dot" aria-hidden="true" />{status?.text ?? "\u00a0"}
      </p>
      <dl className="sr-hours">
        {hours.map((h, i) => (
          <div key={h.days} data-today={i === todayRow || undefined}>
            <dt>{h.days}{i === todayRow && <small>{todayLabel}</small>}</dt>
            <dd>{h.time}</dd>
          </div>
        ))}
        {extra.map((e) => {
          const row = exceptionRow(e, hoursText.closedShort);
          const isToday = e.date === now?.date;
          return (
            <div key={e.date} data-today={isToday || undefined}>
              <dt>{row.days}{isToday && <small>{todayLabel}</small>}</dt>
              <dd>{row.time}</dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}
