import type { Metadata } from "next";
import Link from "next/link";
import { ClaimButton } from "@/components/admin/ClaimButton";
import { Denied } from "@/components/admin/Denied";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { adminText, statusLabel, typeLabel } from "@/content/admin";
import { isLateUnclaimed, showDay, showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { hasFilters, listHref, PAGE_SIZE, readParams, toQuery, type RawParams } from "@/lib/admin/inquiries/params";
import { can } from "@/lib/admin/permissions";
import { inquiryStatuses, inquiryTypes } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Запитвания" };

const t = adminText.list;

export default async function InquiriesPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const { user, store, denied } = await requirePage("inquiries.read", "inquiries.list");
  if (denied) return <Denied />;

  const raw = await searchParams;
  const p = readParams(raw);
  const now = new Date();
  const [{ rows, total }, staff] = await Promise.all([store.inquiries.list(toQuery(p, user.id, now)), store.staff.list()]);
  const workers = staff.filter((s) => can(s.role, "inquiries.work"));
  const name = (id: string | null) => (id ? staff.find((s) => s.id === id)?.name ?? id : null);
  const filtered = hasFilters(p);
  const from = (p.page - 1) * PAGE_SIZE + 1;
  const to = from + rows.length - 1;
  const exportHref = listHref(p, "/api/admin/zapitvania/csv");

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
        {can(user.role, "inquiries.export") && (
          <a href={exportHref} className="ad-btn ad-btn-quiet" download>
            {t.export}
          </a>
        )}
      </header>

      <form className="ad-filters" method="get" role="search" aria-label="Филтри на запитванията">
        <div className="ad-field ad-field-search">
          <label htmlFor="f-q" className="ad-label">{t.search}</label>
          <input id="f-q" name="q" type="search" defaultValue={p.q} placeholder={t.searchPlaceholder} className="ad-input" autoComplete="off" />
        </div>
        <div className="ad-field">
          <label htmlFor="f-status" className="ad-label">{t.status}</label>
          <select id="f-status" name="status" defaultValue={p.status} className="ad-select">
            <option value="active">{t.statusActive}</option>
            {inquiryStatuses.map((s) => (
              <option key={s} value={s}>{statusLabel[s]}</option>
            ))}
            <option value="all">{t.statusAll}</option>
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="f-assignee" className="ad-label">{t.assignee}</label>
          <select id="f-assignee" name="assignee" defaultValue={p.assignee} className="ad-select">
            <option value="">{t.assigneeAll}</option>
            <option value="none">{t.assigneeNone}</option>
            <option value="me">{t.assigneeMe}</option>
            {workers.filter((s) => s.id !== user.id).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="f-type" className="ad-label">{t.type}</label>
          <select id="f-type" name="type" defaultValue={p.type} className="ad-select">
            <option value="">{t.typeAll}</option>
            {inquiryTypes.map((x) => (
              <option key={x} value={x}>{typeLabel[x]}</option>
            ))}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="f-period" className="ad-label">{t.period}</label>
          <select id="f-period" name="period" defaultValue={p.period} className="ad-select">
            {(["all", "7", "30", "90"] as const).map((x) => (
              <option key={x} value={x}>{t.periods[x]}</option>
            ))}
          </select>
        </div>
        {p.task && <input type="hidden" name="task" value={p.task} />}
        <div className="ad-filter-actions">
          <button type="submit" className="ad-btn ad-btn-primary">{t.apply}</button>
          {filtered && (
            <Link href="/admin/zapitvania" className="ad-link">{t.clear}</Link>
          )}
        </div>
      </form>

      {p.task && (
        <p className="ad-chip-line">
          <span className="ad-chip">{t.task[p.task]}</span>
          <Link href={listHref({ ...p, task: "", page: 1 })} className="ad-link">{t.clear}</Link>
        </p>
      )}

      <p className="ad-count" aria-live="polite">{t.count(from, to, total)}</p>

      {rows.length === 0 ? (
        <div className="ad-empty">
          <p>{filtered ? t.emptyFilter : t.emptyNone}</p>
          {filtered && (
            <Link href="/admin/zapitvania" className="ad-btn ad-btn-quiet">{t.clear}</Link>
          )}
        </div>
      ) : (
        <table className="ad-table ad-list">
          <thead>
            <tr>
              <th scope="col">{t.cols.number}</th>
              <th scope="col">{t.cols.received}</th>
              <th scope="col">{t.cols.type}</th>
              <th scope="col">{t.cols.client}</th>
              <th scope="col">{t.cols.status}</th>
              <th scope="col">{t.cols.assignee}</th>
              <th scope="col">{t.cols.next}</th>
              <th scope="col"><span className="sr-only">{t.claim}</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const late = !r.assigneeId && r.status === "new" && isLateUnclaimed(r.createdAt, now.toISOString());
              const overdue = !!r.openTaskOn && r.openTaskOn < toQuery(p, user.id, now).today;
              return (
                <tr key={r.id} data-late={late || undefined}>
                  <th scope="row" data-label={t.cols.number}>
                    <Link href={`/admin/zapitvania/${r.number}`} className="ad-row-link">{r.number}</Link>
                    {late && <span className="ad-late">{t.late}</span>}
                  </th>
                  <td data-label={t.cols.received}>{showTime(r.createdAt)}</td>
                  <td data-label={t.cols.type}>{typeLabel[r.type]}</td>
                  <td data-label={t.cols.client}>{r.contact.name}</td>
                  <td data-label={t.cols.status}><StatusBadge status={r.status} /></td>
                  <td data-label={t.cols.assignee}>{name(r.assigneeId) ?? <span className="ad-muted">{t.none}</span>}</td>
                  <td data-label={t.cols.next} className={overdue ? "ad-alert-text" : undefined}>
                    {r.nextContactOn ? showDay(r.nextContactOn) : <span className="ad-muted">{t.none}</span>}
                  </td>
                  <td className="ad-row-action">
                    <ClaimButton number={r.number} label={t.claim} available={!r.assigneeId && r.status === "new"} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {total > PAGE_SIZE && (
        <nav className="ad-pager" aria-label={t.pages}>
          {p.page > 1 && <Link href={listHref({ ...p, page: p.page - 1 })} className="ad-btn ad-btn-quiet">{t.prev}</Link>}
          {to < total && <Link href={listHref({ ...p, page: p.page + 1 })} className="ad-btn ad-btn-quiet">{t.next}</Link>}
        </nav>
      )}
    </>
  );
}
