import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { LocationEditor } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { contentAdminText as t, locationLabel } from "@/content/admin-content";
import { showroomPage } from "@/content/pages";
import { hoursText } from "@/content/site-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import { working } from "@/lib/admin/content/view";
import { isDay } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { hoursOn, isTime, momentOf, openStatus, showDate, sofiaMoment } from "@/lib/content/hours";
import { LOCATION_IDS, keys, type Location, type LocationId } from "@/lib/content/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export const metadata: Metadata = { title: t.locations.title };

/**
 * Обект: адрес, телефони, седмичен график и изключения за дати. „Какво вижда клиентът?“ смята надписа и часовете
 * за избрана дата и час по софийско време със същите функции като сайта (lib/content/hours.ts).
 */
export default async function LocationEditorPage({ params, searchParams }: Props) {
  const { id } = await params;
  if (!LOCATION_IDS.includes(id as LocationId)) notFound();
  const query = await searchParams;
  const { user, store, denied } = await requirePage("content.read", `content.location ${id}`);
  if (denied) return <Denied />;
  const key = keys.location(id as LocationId);
  const w = await working<Location>(store, key);
  const canEdit = can(user.role, draftPermission("location"));
  const canPublish = can(user.role, publishPermission("location"));

  const now = sofiaMoment(new Date());
  const date = isDay(one(query.data)) ? one(query.data) : now.date;
  const time = isTime(one(query.chas)) ? one(query.chas) : `${String(Math.floor(now.min / 60)).padStart(2, "0")}:${String(now.min % 60).padStart(2, "0")}`;
  const at = momentOf(date, time);
  const hours = hoursOn(w.doc.week, w.doc.exceptions, date);
  const status = openStatus(w.doc.week, w.doc.exceptions, at, showroomPage.status);
  const byException = w.doc.exceptions.some((e) => e.date === date);

  return (
    <RecordFrame store={store} recordKey={key} w={w} title={locationLabel[id as LocationId]} lead={t.locations.lead} back={{ href: "/admin/sadarzhanie/obekti", label: t.locations.title }} onSite={id === "showroom" ? "/shourum" : "/kontakti"} canEdit={canEdit} canPublish={canPublish} preview={{ src: `/admin/pregled-sadarzhanie?kluch=${encodeURIComponent(key)}`, what: locationLabel[id as LocationId] }}>
      <section className="ad-card" aria-labelledby="client-view">
        <h2 id="client-view" className="ad-h2">{t.locations.previewTitle}</h2>
        <p className="ad-muted">{t.locations.previewLead}</p>
        <form method="get" className="ad-form-inline">
          <div className="ad-field">
            <label htmlFor="pv-date" className="ad-label">{t.locations.previewDate}</label>
            <input id="pv-date" name="data" type="date" defaultValue={date} className="ad-input" />
          </div>
          <div className="ad-field">
            <label htmlFor="pv-time" className="ad-label">{t.locations.previewTime}</label>
            <input id="pv-time" name="chas" type="time" defaultValue={time} className="ad-input" />
          </div>
          <button type="submit" className="ad-btn ad-btn-quiet">{t.locations.previewShow}</button>
        </form>
        <dl className="ad-dl" data-testid="client-view">
          <dt>{t.locations.previewDate}</dt>
          <dd>{showDate(date)}, {time}</dd>
          <dt>{t.locations.previewStatus}</dt>
          <dd><strong data-open={status ? String(status.open) : undefined}>{status?.text ?? hoursText.closedLong}</strong></dd>
          <dt>{t.locations.previewHours}</dt>
          <dd>{hours ? `${hours.open}–${hours.close}` : t.locations.previewClosed}</dd>
        </dl>
        <p className="ad-hint">{byException ? t.locations.previewByException : t.locations.previewByWeek}</p>
      </section>
      <p className="ad-card">
        <Link href={`/admin/sadarzhanie/obekti/${id}/poseshtenie`} className="ad-row-link" data-visit-link>{t.locations.visitLink}</Link>
      </p>
      <LocationEditor recordKey={key} version={w.version} initial={w.doc} canEdit={canEdit} canPublish={canPublish} />
    </RecordFrame>
  );
}
