import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { VisitEditor } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { contentAdminText as t, locationLabel } from "@/content/admin-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import { working } from "@/lib/admin/content/view";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { LOCATION_IDS, keys, type LocationId, type VisitDoc } from "@/lib/content/types";
import { normalizeVisit, visitShown } from "@/lib/content/visit";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: t.locations.visitLink };

/**
 * „Как да ни намерите“ за обекта: вход, паркиране, път и снимки. Като фирмените факти: на сайта излиза само
 * попълненото и потвърденото, редакторът предлага, публикува собственикът (lib/admin/content/rights.ts).
 */
export default async function VisitEditorPage({ params }: Props) {
  const { id } = await params;
  if (!LOCATION_IDS.includes(id as LocationId)) notFound();
  const { user, store, denied } = await requirePage("content.read", `content.visit ${id}`);
  if (denied) return <Denied />;
  const key = keys.visit(id as LocationId);
  const w = await working<VisitDoc>(store, key);
  const canEdit = can(user.role, draftPermission("visit"));
  const canPublish = can(user.role, publishPermission("visit"));
  const live = visitShown(normalizeVisit(w.live));
  const v = t.visit;
  const place = locationLabel[id as LocationId];

  return (
    <RecordFrame store={store} recordKey={key} w={w} title={v.title(place)} lead={v.lead} back={{ href: `/admin/sadarzhanie/obekti/${id}`, label: place }} onSite={id === "showroom" ? "/shourum" : "/kontakti"} canEdit={canEdit} canPublish={canPublish} preview={{ src: `/admin/pregled-sadarzhanie?kluch=${encodeURIComponent(key)}`, what: place }}>
      <section className="ad-card" aria-labelledby="visit-now">
        <h2 id="visit-now" className="ad-h2">{v.nowTitle}</h2>
        <ul className="ad-plain-list" data-testid="visit-now">
          {(["entrance", "parking", "route"] as const).map((n) => {
            const shown = live.notes.some((x) => x.id === n);
            return (
              <li key={n}>
                {v.notes[n].label}: <span className="ad-chip" data-state={shown ? "published" : "default"}>{shown ? v.shownNow : v.hiddenNow}</span>
              </li>
            );
          })}
          <li>
            {v.photos}: <span className="ad-chip" data-state={live.photos.length ? "published" : "default"}>{live.photos.length ? `${v.shownNow} (${live.photos.length})` : v.hiddenNow}</span>
          </li>
        </ul>
      </section>
      <VisitEditor recordKey={key} version={w.version} initial={w.doc} canEdit={canEdit} canPublish={canPublish} />
    </RecordFrame>
  );
}
