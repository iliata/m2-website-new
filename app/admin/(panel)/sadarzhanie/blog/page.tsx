import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { contentAdminText as t } from "@/content/admin-content";
import { postRows, type PostRow } from "@/lib/admin/content/view";
import { showDay, showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { isLive } from "@/lib/content";

export const metadata: Metadata = { title: t.blog.title };

type Status = "live" | "scheduled" | "draft" | "archived" | "new";
const FILTERS = ["all", "live", "scheduled", "draft", "archived"] as const;
type Filter = (typeof FILTERS)[number];

function statusOf(row: PostRow, now: Date): Status {
  if (!row.live) return "new";
  if (row.live.archived) return "archived";
  return isLive(row.live, now) ? "live" : "scheduled";
}

/** Статиите по състояние: на сайта, насрочени, с чернова, махнати. */
export default async function BlogList({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user, store, denied } = await requirePage("content.read", "content.blog");
  if (denied) return <Denied />;
  const query = await searchParams;
  const filter: Filter = FILTERS.includes(query.pokazhi as Filter) ? (query.pokazhi as Filter) : "all";
  const now = new Date();
  const rows = (await postRows(store)).map((r) => ({ ...r, status: statusOf(r, now) }));
  const shown = rows.filter((r) => filter === "all" || (filter === "draft" ? r.record?.draft != null : r.status === filter));
  const count = (f: Filter) => rows.filter((r) => f === "all" || (f === "draft" ? r.record?.draft != null : r.status === f)).length;
  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.blog.title}</h1>
          <p className="ad-muted">{t.blog.lead}</p>
        </div>
        {can(user.role, "content.edit") && <Link href="/admin/sadarzhanie/blog/nova" className="ad-btn ad-btn-primary">{t.blog.newPost}</Link>}
      </header>
      <nav aria-label={t.blog.filter} className="ad-tabs">
        {FILTERS.map((f) => (
          <Link key={f} href={f === "all" ? "/admin/sadarzhanie/blog" : `/admin/sadarzhanie/blog?pokazhi=${f}`} className="ad-tab" aria-current={f === filter ? "page" : undefined}>
            {t.blog.filters[f]} <span className="ad-count">{count(f)}</span>
          </Link>
        ))}
      </nav>
      <section className="ad-card" aria-label={t.blog.count(shown.length)}>
        <p className="ad-muted">{t.blog.count(shown.length)}</p>
        <table className="ad-table ad-list ad-content-list">
          <thead>
            <tr>
              <th scope="col">{t.blog.cols.title}</th>
              <th scope="col">{t.blog.cols.status}</th>
              <th scope="col">{t.blog.cols.date}</th>
              <th scope="col">{t.blog.cols.publishAt}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <th scope="row" data-label={t.blog.cols.title}>
                  <Link href={`/admin/sadarzhanie/blog/${r.id}`} className="ad-row-link">{r.doc.title || t.none}</Link>
                  <span className="ad-small ad-muted"> /blog/{r.doc.slug}</span>
                </th>
                <td data-label={t.blog.cols.status}>
                  <span className="ad-chip" data-state={r.status}>{t.blog.status[r.status]}</span>
                  {r.record?.draft != null && r.status !== "new" && <span className="ad-chip" data-state="draft">{t.blog.status.draft}</span>}
                </td>
                <td data-label={t.blog.cols.date}>{r.doc.date ? showDay(r.doc.date) : <span className="ad-muted">{t.none}</span>}</td>
                <td data-label={t.blog.cols.publishAt}>{showTime((r.live ?? r.doc).publishAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
