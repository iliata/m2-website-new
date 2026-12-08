import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { contentAdminText as t, docStateLabel, locationLabel } from "@/content/admin-content";
import { showroomPage } from "@/content/pages";
import { hoursText } from "@/content/site-content";
import { working } from "@/lib/admin/content/view";
import { requirePage } from "@/lib/admin/guard";
import { addressLine } from "@/lib/content";
import { exceptionRow, hoursOn, openStatus, sofiaMoment, upcomingExceptions } from "@/lib/content/hours";
import { LOCATION_IDS, keys, type Location } from "@/lib/content/types";

export const metadata: Metadata = { title: t.locations.title };

/** Шоурумът, складът и офисът: адрес, работното време днес и следващото изключение. */
export default async function LocationsList() {
  const { store, denied } = await requirePage("content.read", "content.locations");
  if (denied) return <Denied />;
  const all = await Promise.all(LOCATION_IDS.map((id) => working<Location>(store, keys.location(id))));
  const now = sofiaMoment(new Date());
  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.locations.title}</h1>
          <p className="ad-muted">{t.locations.lead}</p>
        </div>
      </header>
      <div className="ad-location-cards">
        {LOCATION_IDS.map((id, i) => {
          const { live: loc, state } = all[i];
          const today = hoursOn(loc.week, loc.exceptions, now.date);
          const status = openStatus(loc.week, loc.exceptions, now, showroomPage.status);
          const next = upcomingExceptions(loc.exceptions, now.date, 366)[0];
          return (
            <section key={id} className="ad-card" aria-labelledby={`loc-${id}`}>
              <h2 id={`loc-${id}`} className="ad-h2">{locationLabel[id]}</h2>
              <p className="ad-meta"><span className="ad-chip" data-state={state}>{docStateLabel[state]}</span></p>
              <dl className="ad-dl ad-dl-tight">
                <dt>{t.locations.cols.name}</dt>
                <dd>{loc.name || t.none}</dd>
                <dt>{t.locations.cols.address}</dt>
                <dd>{addressLine(loc) ?? <span className="ad-muted">{t.none}</span>}</dd>
                <dt>{t.locations.cols.today}</dt>
                <dd>{today ? `${today.open}–${today.close}` : hoursText.closedLong}{status ? ` · ${status.text}` : ""}</dd>
                <dt>{t.locations.cols.next}</dt>
                <dd>{next ? `${exceptionRow(next, hoursText.closedShort).days}: ${exceptionRow(next, hoursText.closedShort).time}` : <span className="ad-muted">{t.locations.noExceptions}</span>}</dd>
              </dl>
              <Link href={`/admin/sadarzhanie/obekti/${id}`} className="ad-btn ad-btn-quiet">{t.locations.edit}</Link>
            </section>
          );
        })}
      </div>
    </>
  );
}
