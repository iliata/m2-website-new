import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { contentAdminText as t, docStateLabel, pageLabel } from "@/content/admin-content";
import { stateOf, working } from "@/lib/admin/content/view";
import { showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { FAQ_PAGES, LEGAL_PAGES, PAGE_IDS, keys, pagePath, type FaqDoc } from "@/lib/content/types";

export const metadata: Metadata = { title: t.pages.title };

/** Страниците (без правните) и въпросите с отговори: състояние и последна промяна. */
export default async function PagesList() {
  const { store, denied } = await requirePage("content.read", "content.pages");
  if (denied) return <Denied />;
  const ids = PAGE_IDS.filter((id) => !LEGAL_PAGES.includes(id));
  const records = await Promise.all(ids.map((id) => store.content.get(keys.page(id))));
  const faq = await working<FaqDoc>(store, keys.faq);
  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.pages.title}</h1>
          <p className="ad-muted">{t.pages.lead}</p>
        </div>
      </header>
      <section className="ad-card" aria-labelledby="pages-list">
        <h2 id="pages-list" className="ad-h2">{t.pages.cols.page}</h2>
        <table className="ad-table ad-list ad-content-list">
          <thead>
            <tr>
              <th scope="col">{t.pages.cols.page}</th>
              <th scope="col">{t.pages.cols.state}</th>
              <th scope="col">{t.pages.cols.updated}</th>
              <th scope="col">{t.pages.cols.faq}</th>
            </tr>
          </thead>
          <tbody>
            {ids.map((id, i) => {
              const r = records[i];
              const state = stateOf(r);
              const count = faq.doc.items.filter((x) => x.page === id).length;
              return (
                <tr key={id}>
                  <th scope="row" data-label={t.pages.cols.page}>
                    <Link href={`/admin/sadarzhanie/stranitsi/${id}`} className="ad-row-link">{pageLabel[id]}</Link>
                    <span className="ad-small ad-muted"> {pagePath[id]}</span>
                  </th>
                  <td data-label={t.pages.cols.state}><span className="ad-chip" data-state={state}>{docStateLabel[state]}</span></td>
                  <td data-label={t.pages.cols.updated}>{r ? showTime(r.updatedAt) : <span className="ad-muted">{t.none}</span>}</td>
                  <td data-label={t.pages.cols.faq}>{FAQ_PAGES.includes(id) ? t.pages.faqCount(count) : <span className="ad-muted">{t.none}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="ad-card" aria-labelledby="faq-title">
        <h2 id="faq-title" className="ad-h2">{t.pages.faqTitle}</h2>
        <p className="ad-muted">
          {t.pages.faqLead} <span className="ad-chip" data-state={faq.state}>{docStateLabel[faq.state]}</span>
        </p>
        <p><Link href="/admin/sadarzhanie/stranitsi/vaprosi" className="ad-btn ad-btn-quiet">{t.pages.editFaq}</Link></p>
      </section>
    </>
  );
}
