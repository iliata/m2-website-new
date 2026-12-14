import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { FactsEditor } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { contentAdminText as t, docStateLabel, factLabel, pageLabel } from "@/content/admin-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import { stateOf, working } from "@/lib/admin/content/view";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { factShown } from "@/lib/content";
import { LEGAL_PAGES, keys, type FactsDoc } from "@/lib/content/types";

export const metadata: Metadata = { title: t.firm.title };

/** Фирмените факти (видими само попълнени и потвърдени) и правните текстове. Публикува само собственикът. */
export default async function FirmPage() {
  const { user, store, denied } = await requirePage("content.edit", "content.firm");
  if (denied) return <Denied />;
  const w = await working<FactsDoc>(store, keys.facts);
  const legal = await Promise.all(LEGAL_PAGES.map((id) => store.content.get(keys.page(id))));
  const canEdit = can(user.role, draftPermission("facts"));
  const canPublish = can(user.role, publishPermission("facts"));
  return (
    <RecordFrame store={store} recordKey={keys.facts} w={w} title={t.firm.title} lead={t.firm.lead} back={{ href: "/admin", label: t.back }} canEdit={canEdit} canPublish={canPublish} preview={{ src: "/admin/pregled-sadarzhanie?kluch=facts", what: t.firm.factsTitle }}>
      <section className="ad-card" aria-labelledby="facts-title">
        <h2 id="facts-title" className="ad-h2">{t.firm.factsTitle}</h2>
        <p className="ad-muted">{t.firm.factsLead}</p>
        <ul className="ad-plain-list">
          {w.live.items.map((f) => (
            <li key={f.id}>
              {factLabel[f.id].label}: <span className="ad-chip" data-state={factShown(f) ? "published" : "default"}>{factShown(f) ? t.firm.shownNow : t.firm.hiddenNow}</span>
            </li>
          ))}
        </ul>
      </section>
      <FactsEditor recordKey={keys.facts} version={w.version} initial={{ ...w.doc, notes: { delivery: w.doc.notes?.delivery ?? "" } }} canEdit={canEdit} canPublish={canPublish} />
      <section className="ad-card" aria-labelledby="legal-title">
        <h2 id="legal-title" className="ad-h2">{t.firm.legalTitle}</h2>
        <p className="ad-muted">{t.firm.legalLead}</p>
        <ul className="ad-plain-list">
          {LEGAL_PAGES.map((id, i) => (
            <li key={id}>
              <Link href={`/admin/nastroyki/firma/${id}`} className="ad-row-link">{pageLabel[id]}</Link>{" "}
              <span className="ad-chip" data-state={stateOf(legal[i])}>{docStateLabel[stateOf(legal[i])]}</span>
            </li>
          ))}
        </ul>
      </section>
    </RecordFrame>
  );
}
