import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { SiteClaimButton } from "@/components/admin/SiteOwnerForms";
import { SiteStatusBadge } from "@/components/admin/SiteStatusBadge";
import { agentAdminText, siteSourceLabel, siteStatusLabel } from "@/content/admin-agent";
import { showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { hasSiteFilters, readSiteParams, siteInquiriesBase, siteListHref, SITE_PAGE_SIZE, toSiteQuery, type RawParams } from "@/lib/admin/site-inquiries/params";
import { inquiryAge, isActiveStatus, isOverdueNew, overdueNewHours, responseTarget } from "@/lib/inquiries/admin-list";
import { inquiryStoreOrNull } from "@/lib/inquiries/agent-runtime";
import { inquirySources, inquiryStatuses } from "@/lib/inquiries/types";

export const metadata: Metadata = { title: "Запитвания" };

const t = agentAdminText.list;

/**
 * Единственият списък със запитвания: всичко от формите на сайта, със статуса (от агента или от служител),
 * отговорника и срока за първа реакция. Правата: собственик и продажби (§7).
 */
export default async function SiteInquiriesPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const { user, store: admin, denied } = await requirePage("inquiries.read", "site-inquiries.list");
  if (denied) return <Denied />;

  const p = readSiteParams(await searchParams);
  const store = inquiryStoreOrNull();
  const now = new Date();
  const hours = overdueNewHours();
  const [{ rows, total }, staff] = await Promise.all([
    store ? store.adminList(toSiteQuery(p, { userId: user.id, now, hours })) : { rows: [], total: 0 },
    admin.staff.list(),
  ]);
  const workers = staff.filter((s) => s.active && can(s.role, "inquiries.work"));
  const nameOf = (id: string | null | undefined) => (id ? staff.find((s) => s.id === id)?.name ?? id : null);
  const canWork = can(user.role, "inquiries.work");
  const filtered = hasSiteFilters(p);
  const from = (p.page - 1) * SITE_PAGE_SIZE + 1;
  const to = from + rows.length - 1;

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
      </header>

      <form className="ad-filters" method="get" role="search" aria-label={t.filtersLabel}>
        <div className="ad-field ad-field-search">
          <label htmlFor="sf-q" className="ad-label">{t.search}</label>
          <input id="sf-q" name="q" type="search" defaultValue={p.q} placeholder={t.searchPlaceholder} className="ad-input" autoComplete="off" />
        </div>
        <div className="ad-field">
          <label htmlFor="sf-status" className="ad-label">{t.status}</label>
          <select id="sf-status" name="status" defaultValue={p.status} className="ad-select">
            <option value="all">{t.statusAll}</option>
            <option value="active">{t.statusActive}</option>
            {inquiryStatuses.map((s) => (
              <option key={s} value={s}>{siteStatusLabel[s]}</option>
            ))}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="sf-source" className="ad-label">{t.source}</label>
          <select id="sf-source" name="source" defaultValue={p.source} className="ad-select">
            <option value="">{t.sourceAll}</option>
            {inquirySources.map((s) => (
              <option key={s} value={s}>{siteSourceLabel[s]}</option>
            ))}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="sf-who" className="ad-label">{t.assignee}</label>
          <select id="sf-who" name="otgovornik" defaultValue={p.assignee} className="ad-select">
            <option value="">{t.assigneeAll}</option>
            <option value="me">{t.assigneeMine}</option>
            <option value="none">{t.assigneeNone}</option>
            {workers.filter((w) => w.id !== user.id).map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>
        <label className="ad-radio ad-filter-check">
          <input type="checkbox" name="prosrocheni" value="1" defaultChecked={p.overdue} /> {t.overdueOnly}
        </label>
        <div className="ad-field">
          <label htmlFor="sf-from" className="ad-label">{t.from}</label>
          <input id="sf-from" name="from" type="date" defaultValue={p.from} className="ad-input" />
        </div>
        <div className="ad-field">
          <label htmlFor="sf-to" className="ad-label">{t.to}</label>
          <input id="sf-to" name="to" type="date" defaultValue={p.to} className="ad-input" />
        </div>
        <div className="ad-filter-actions">
          <button type="submit" className="ad-btn ad-btn-primary">{t.apply}</button>
          {filtered && (
            <Link href={siteInquiriesBase} className="ad-link">{t.clear}</Link>
          )}
        </div>
      </form>

      <p className="ad-count" aria-live="polite">{t.count(from, to, total)}</p>

      {rows.length === 0 ? (
        <div className="ad-empty">
          <p>{filtered ? t.emptyFilter : t.emptyNone}</p>
          {filtered && (
            <Link href={siteInquiriesBase} className="ad-btn ad-btn-quiet">{t.clear}</Link>
          )}
        </div>
      ) : (
        <table className="ad-table ad-list">
          <thead>
            <tr>
              <th scope="col">{t.cols.client}</th>
              <th scope="col">{t.cols.received}</th>
              <th scope="col">{t.cols.source}</th>
              <th scope="col">{t.cols.items}</th>
              <th scope="col">{t.cols.status}</th>
              <th scope="col">{t.cols.assignee}</th>
              <th scope="col">{t.cols.target}</th>
              <th scope="col">{t.cols.offer}</th>
              <th scope="col">{t.cols.age}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const overdue = isOverdueNew(r, now, hours);
              const age = inquiryAge(r.createdAt, now);
              const target = responseTarget(r, now, hours);
              const owner = nameOf(r.assigneeId);
              // името е написано от клиента: React го показва като текст, никога като HTML
              const name = r.customer.name.trim() || t.noName;
              return (
                <tr key={r.id} data-late={overdue || undefined} data-status={r.status} data-assignee={r.assigneeId ?? ""} data-target={target.state}>
                  <th scope="row" data-label={t.cols.client}>
                    <Link href={`${siteInquiriesBase}/${r.id}`} className="ad-row-link" aria-label={t.open(name)}>{name}</Link>
                    <span className="ad-code ad-row-number" data-inquiry-number>{r.number}</span>
                    {overdue && <span className="ad-late">{t.overdue}</span>}
                  </th>
                  <td data-label={t.cols.received}>{showTime(r.createdAt)}</td>
                  <td data-label={t.cols.source}>{siteSourceLabel[r.source]}</td>
                  <td data-label={t.cols.items}>{t.items(r.items.length)}</td>
                  <td data-label={t.cols.status}><SiteStatusBadge status={r.status} /></td>
                  <td data-label={t.cols.assignee} className="ad-row-action">
                    {owner ?? <span className="ad-muted">{t.nobody}</span>}
                    {!owner && canWork && isActiveStatus(r.status) && <SiteClaimButton inquiryId={r.id} label={t.claimFor(name)} compact />}
                  </td>
                  <td data-label={t.cols.target} className={target.state === "overdue" ? "ad-alert-text" : undefined}>
                    {target.state === "pending" ? t.target.pending(showTime(target.dueAt)) : target.state === "overdue" ? t.target.overdue(showTime(target.dueAt)) : t.target[target.state]}
                  </td>
                  <td data-label={t.cols.offer}>
                    {r.agentRefs.bizzioOfferNumber ? <span className="ad-code">{r.agentRefs.bizzioOfferNumber}</span> : <span className="ad-muted">{t.noOffer}</span>}
                  </td>
                  <td data-label={t.cols.age} className={overdue ? "ad-alert-text" : undefined}>{t.age(age.value, age.unit)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {total > SITE_PAGE_SIZE && (
        <nav className="ad-pager" aria-label={t.pages}>
          {p.page > 1 && <Link href={siteListHref({ ...p, page: p.page - 1 })} className="ad-btn ad-btn-quiet">{t.prev}</Link>}
          {to < total && <Link href={siteListHref({ ...p, page: p.page + 1 })} className="ad-btn ad-btn-quiet">{t.next}</Link>}
        </nav>
      )}

      <p className="ad-muted ad-small">{t.targetNote(hours)} {t.overdueNote(hours)}</p>
    </>
  );
}
