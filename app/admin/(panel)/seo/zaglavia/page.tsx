import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { SeoEditor } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { contentAdminText as t, docStateLabel } from "@/content/admin-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import { stateOf, working } from "@/lib/admin/content/view";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { catalog } from "@/lib/catalog";
import { seoEntries, type SeoEntry } from "@/lib/content/seo";
import { keys, type SeoDoc } from "@/lib/content/types";

export const metadata: Metadata = { title: t.seo.title };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Заглавие и описание за Google по страница, раздел и категория; празно поле = подразбиращото се. */
export default async function SeoTitlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user, store, denied } = await requirePage("content.edit", "content.seo");
  if (denied) return <Denied />;
  const query = await searchParams;
  const entries = seoEntries(await catalog.categories());
  const chosen = entries.find((e) => e.path === one(query.put));
  const records = new Map((await store.content.records("seo")).map((r) => [r.key.slice(4), r]));
  const canEdit = can(user.role, draftPermission("seo"));
  const canPublish = can(user.role, publishPermission("seo"));

  if (chosen) {
    const key = keys.seo(chosen.path);
    const w = await working<SeoDoc>(store, key);
    return (
      <RecordFrame store={store} recordKey={key} w={w} title={`${t.seo.title}: ${chosen.label}`} lead={t.seo.lead} back={{ href: "/admin/seo/zaglavia", label: t.seo.title }} onSite={chosen.path} canEdit={canEdit} canPublish={canPublish}>
        <section className="ad-card">
          <SeoEditor recordKey={key} version={w.version} initial={w.doc} canEdit={canEdit} canPublish={canPublish} auto={{ title: chosen.title, description: chosen.description }} path={chosen.path} />
        </section>
      </RecordFrame>
    );
  }

  const group = (kind: SeoEntry["kind"]) => entries.filter((e) => e.kind === kind);
  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.seo.title}</h1>
          <p className="ad-muted">{t.seo.lead}</p>
        </div>
      </header>
      <p className="ad-muted">
        {t.seo.seriesNote} <Link href="/admin/katalog/serii" className="ad-link">{t.seo.seriesLink}</Link>
      </p>
      {(["page", "section", "category"] as const).map((kind) => (
        <section key={kind} className="ad-card" aria-labelledby={`seo-${kind}`}>
          <h2 id={`seo-${kind}`} className="ad-h2">{t.seo.groups[kind]}</h2>
          <table className="ad-table ad-list ad-content-list">
            <thead>
              <tr>
                <th scope="col">{t.seo.cols.page}</th>
                <th scope="col">{t.seo.cols.title}</th>
                <th scope="col">{t.seo.cols.state}</th>
              </tr>
            </thead>
            <tbody>
              {group(kind).map((e) => {
                const r = records.get(e.path) ?? null;
                const own = (r?.published as SeoDoc | null)?.title;
                const state = stateOf(r);
                return (
                  <tr key={e.path}>
                    <th scope="row" data-label={t.seo.cols.page}>
                      <Link href={`/admin/seo/zaglavia?put=${encodeURIComponent(e.path)}`} className="ad-row-link">{e.label}</Link>
                      <span className="ad-small ad-muted"> {e.path}</span>
                    </th>
                    <td data-label={t.seo.cols.title}>{own || <span className="ad-muted">{t.seo.inherited}: {e.title}</span>}</td>
                    <td data-label={t.seo.cols.state}><span className="ad-chip" data-state={state}>{docStateLabel[state]}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
    </>
  );
}
