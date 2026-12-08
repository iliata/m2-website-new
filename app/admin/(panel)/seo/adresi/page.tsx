import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { RedirectEditor } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { RunCheck } from "@/components/admin/content/RunCheck";
import { contentAdminText as t, problemHelp, problemLabel } from "@/content/admin-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import type { LinkProblem } from "@/lib/admin/content/types";
import { baseRedirects, working } from "@/lib/admin/content/view";
import { showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { keys, type RedirectDoc } from "@/lib/content/types";

export const metadata: Metadata = { title: t.redirects.title };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const r = t.redirects;
const PAGE_SIZE = 50;

/**
 * Старите адреси и новите им страници, проверката на връзките и предложенията. Редакторът предлага, собственикът
 * публикува (сървърът проверява правото при всяко действие).
 */
export default async function RedirectsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user, store, denied } = await requirePage("redirects.read", "redirects.list");
  if (denied) return <Denied />;
  const query = await searchParams;
  const canEdit = can(user.role, draftPermission("redirect"));
  const canPublish = can(user.role, publishPermission("redirect"));
  const from = one(query.ot).trim();

  if (from && /^\/(?:bg(?:\/|$)|blog\/)[^\s<>"']*$/.test(from)) {
    const key = keys.redirect(from);
    const w = await working<RedirectDoc>(store, key);
    return (
      <RecordFrame store={store} recordKey={key} w={w} title={from} lead={r.formLead} back={{ href: "/admin/seo/adresi", label: r.title }} canEdit={canEdit} canPublish={canPublish}>
        <section className="ad-card">
          <RedirectEditor recordKey={key} version={w.version} initial={w.doc} canEdit={canEdit} canPublish={canPublish} />
        </section>
      </RecordFrame>
    );
  }

  const [records, runs] = await Promise.all([store.content.records("redirect"), store.content.runs("links", 1)]);
  const last = runs[0];
  const own = new Map(records.map((x) => [x.key.slice("redirect:".length), x]));
  const problemsByFrom = new Map<string, LinkProblem>();
  for (const p of last?.problems ?? []) if (p.where === "redirect" && !problemsByFrom.has(p.from)) problemsByFrom.set(p.from, p);

  // всички адреси: старият списък и добавените от панела
  const all = new Map<string, string | null>(baseRedirects().map((x) => [x.from, x.to]));
  for (const [f, rec] of own) all.set(f, ((rec.published ?? rec.draft) as RedirectDoc).to);
  const q = one(query.q).trim().toLowerCase();
  const page = Math.max(1, Number.parseInt(one(query.stranitsa), 10) || 1);
  const hits = [...all].filter(([f, to]) => !q || f.toLowerCase().includes(q) || (to ?? "").toLowerCase().includes(q));
  const rows = hits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const proposals = records.filter((x) => x.draft !== null);
  const statusOf = (f: string) => {
    const rec = own.get(f);
    if (rec?.draft) return r.statusProposal;
    if (rec?.published) return (rec.published as RedirectDoc).to ? r.statusPublished : r.statusDecision;
    return r.statusBase;
  };
  const checked = (f: string) => {
    if (!last) return <span className="ad-muted">{r.notChecked}</span>;
    const p = problemsByFrom.get(f);
    return p ? <span className="ad-alert-text">{problemLabel[p.kind]}</span> : r.ok;
  };

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{r.title}</h1>
          <p className="ad-muted">{r.lead}</p>
        </div>
      </header>
      <dl className="ad-stats">
        <div className="ad-stat"><dt className="ad-stat-label">{r.stats.total}</dt><dd className="ad-stat-num">{all.size}</dd></div>
        <div className="ad-stat"><dt className="ad-stat-label">{r.stats.own}</dt><dd className="ad-stat-num">{records.filter((x) => x.published !== null).length}</dd></div>
        <div className="ad-stat"><dt className="ad-stat-label">{r.stats.proposals}</dt><dd className="ad-stat-num">{proposals.length}</dd></div>
        <div className="ad-stat"><dt className="ad-stat-label">{r.stats.lastCheck}</dt><dd className="ad-stat-note">{last ? `${showTime(last.at)} · ${t.done.checked(last.count, last.problems.length)}` : r.never}</dd></div>
      </dl>

      <section className="ad-card" aria-labelledby="check-title">
        <h2 id="check-title" className="ad-h2">{r.check}</h2>
        <p className="ad-muted">{r.checkLead}</p>
        <RunCheck kind="links" />
        {last && (
          <>
            <h3 className="ad-h3">{r.problemsTitle}</h3>
            {last.problems.length === 0 ? (
              <p className="ad-empty-line">{r.noProblems}</p>
            ) : (
              <table className="ad-table ad-table-compact ad-list ad-content-list" data-testid="link-problems">
                <thead>
                  <tr>
                    <th scope="col">{r.cols.kind}</th>
                    <th scope="col">{r.cols.where}</th>
                    <th scope="col">{r.cols.from}</th>
                    <th scope="col">{r.cols.to}</th>
                    <th scope="col">{r.cols.detail}</th>
                  </tr>
                </thead>
                <tbody>
                  {last.problems.slice(0, 200).map((p, i) => (
                    <tr key={i}>
                      <td data-label={r.cols.kind}><span className="ad-chip" data-state={p.kind} title={problemHelp[p.kind]}>{problemLabel[p.kind]}</span></td>
                      <td data-label={r.cols.where}>{r.where[p.where]}</td>
                      <td data-label={r.cols.from} className="ad-code">{p.where === "redirect" ? <Link href={`/admin/seo/adresi?ot=${encodeURIComponent(p.from)}`} className="ad-link">{p.from}</Link> : p.from}</td>
                      <td data-label={r.cols.to} className="ad-code">{p.to ?? "—"}</td>
                      <td data-label={r.cols.detail}>{p.detail || problemHelp[p.kind]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </section>

      {proposals.length > 0 && (
        <section className="ad-card" aria-labelledby="proposals-title">
          <h2 id="proposals-title" className="ad-h2">{r.stats.proposals}</h2>
          <ul className="ad-plain-list">
            {proposals.map((x) => {
              const d = x.draft as RedirectDoc;
              return (
                <li key={x.key}>
                  <Link href={`/admin/seo/adresi?ot=${encodeURIComponent(d.from)}`} className="ad-link ad-code">{d.from}</Link> → <span className="ad-code">{d.to ?? r.statusDecision}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {canEdit && (
        <section className="ad-card" aria-labelledby="new-title">
          <h2 id="new-title" className="ad-h2">{r.formTitle}</h2>
          <p className="ad-muted">{r.formLead}</p>
          <form method="get" className="ad-form-inline">
            <div className="ad-field">
              <label htmlFor="r-from" className="ad-label">{r.from}</label>
              <input id="r-from" name="ot" className="ad-input ad-code" placeholder="/bg/…" required pattern="/(bg|blog/).*" />
            </div>
            <button type="submit" className="ad-btn ad-btn-quiet">{r.edit}</button>
          </form>
        </section>
      )}

      <section className="ad-card" aria-labelledby="all-title">
        <h2 id="all-title" className="ad-h2">{r.stats.total}</h2>
        <form method="get" className="ad-form-inline" role="search">
          <div className="ad-field">
            <label htmlFor="r-q" className="ad-label">{r.search}</label>
            <input id="r-q" name="q" defaultValue={q} className="ad-input" />
          </div>
          <button type="submit" className="ad-btn ad-btn-quiet">{r.searchButton}</button>
        </form>
        <p className="ad-muted">{r.found(hits.length)}</p>
        <table className="ad-table ad-list ad-content-list">
          <thead>
            <tr>
              <th scope="col">{r.cols.from}</th>
              <th scope="col">{r.cols.to}</th>
              <th scope="col">{r.cols.status}</th>
              <th scope="col">{r.cols.checked}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([f, to]) => (
              <tr key={f}>
                <th scope="row" data-label={r.cols.from} className="ad-code">
                  <Link href={`/admin/seo/adresi?ot=${encodeURIComponent(f)}`} className="ad-row-link">{f}</Link>
                </th>
                <td data-label={r.cols.to} className="ad-code">{to ?? <span className="ad-muted">{r.statusDecision}</span>}</td>
                <td data-label={r.cols.status}>{statusOf(f)}</td>
                <td data-label={r.cols.checked}>{checked(f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {hits.length > PAGE_SIZE && (
          <nav className="ad-pager" aria-label={r.stats.total}>
            {page > 1 && <Link href={`/admin/seo/adresi?q=${encodeURIComponent(q)}&stranitsa=${page - 1}`} className="ad-link">← {page - 1}</Link>}
            <span>{page} / {Math.ceil(hits.length / PAGE_SIZE)}</span>
            {page * PAGE_SIZE < hits.length && <Link href={`/admin/seo/adresi?q=${encodeURIComponent(q)}&stranitsa=${page + 1}`} className="ad-link">{page + 1} →</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
