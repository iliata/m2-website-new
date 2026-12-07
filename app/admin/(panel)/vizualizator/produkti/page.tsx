import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { ActionForm, Submit } from "@/components/admin/catalog/ActionForm";
import { catalogAdminText, tryStateLabel, trySurfaceLabel } from "@/content/admin-catalog";
import { liftBrand, restrictBrand, resumeTrying, stopTrying } from "@/lib/admin/catalog/actions";
import { loadTryRows, type TryRow, type TryState, type TrySurface } from "@/lib/admin/catalog/view";
import { showDay, sofiaDay } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { sourceCatalog } from "@/lib/catalog";

export const metadata: Metadata = { title: "Продукти за пробване" };

const t = catalogAdminText.tryable;
const STATES: TryState[] = ["check", "allowed", "stopped"];
const SURFACES: TrySurface[] = ["floor", "wall", "door", "fixture"];
const PAGE = 50;

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function hrefOf(p: { sastoyanie?: string; povarhnost?: string; q?: string; page?: number }) {
  const q = new URLSearchParams();
  if (p.sastoyanie) q.set("sastoyanie", p.sastoyanie);
  if (p.povarhnost) q.set("povarhnost", p.povarhnost);
  if (p.q) q.set("q", p.q);
  if (p.page && p.page > 1) q.set("page", String(p.page));
  const s = q.toString();
  return s ? `/admin/vizualizator/produkti?${s}` : "/admin/vizualizator/produkti";
}

function decision(r: TryRow, who: Map<string, string>) {
  if (r.brand) return t.brandStopped(r.brand.brand);
  if (r.stop) return t.stoppedBy((r.stop.by && who.get(r.stop.by)) || "панела", showDay(sofiaDay(r.stop.at)));
  if (r.reviewed) return t.reviewed;
  return null;
}

export default async function TryablePage({ searchParams }: { searchParams: Promise<Raw> }) {
  const { user, store, denied } = await requirePage("catalog.read", "visualizer.products");
  if (denied) return <Denied />;
  const raw = await searchParams;
  const state = STATES.find((s) => s === one(raw.sastoyanie)) ?? "";
  const surface = SURFACES.find((s) => s === one(raw.povarhnost)) ?? "";
  const q = one(raw.q).trim().slice(0, 80);
  const [all, brands, staff, series] = await Promise.all([loadTryRows(store), store.catalog.brandRestrictions(), store.staff.list(), sourceCatalog.listSeries()]);
  const who = new Map(staff.map((s) => [s.id, s.name]));
  const canStop = can(user.role, "visualizer.stop");
  const canBrand = can(user.role, "visualizer.brand");

  const needle = q.toLocaleLowerCase("bg");
  const bySurface = all.filter((r) => !surface || r.surface === surface).filter((r) => !q || r.code === q || r.name.toLocaleLowerCase("bg").includes(needle) || r.series.name.toLocaleLowerCase("bg").includes(needle));
  const counts = Object.fromEntries(STATES.map((s) => [s, bySurface.filter((r) => r.state === s).length])) as Record<TryState, number>;
  const found = bySurface.filter((r) => !state || r.state === state);
  const total = found.length;
  const page = Math.min(Math.max(1, Number.parseInt(one(raw.page), 10) || 1), Math.max(1, Math.ceil(total / PAGE)));
  const rows = found.slice((page - 1) * PAGE, page * PAGE);
  const from = total ? (page - 1) * PAGE + 1 : 0;
  const to = from + rows.length - 1;
  const restricted = new Set(brands.map((b) => b.brand));
  const brandNames = [...new Set(series.map((s) => s.brand).filter((b): b is string => !!b))].filter((b) => !restricted.has(b)).sort((a, b) => a.localeCompare(b, "bg"));

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
      </header>

      <nav className="ad-tabs" aria-label={t.filter}>
        <Link href={hrefOf({ povarhnost: surface, q })} className="ad-tab" aria-current={state === "" ? "page" : undefined}>
          {t.all} <span className="ad-muted">({bySurface.length})</span>
        </Link>
        {STATES.map((s) => (
          <Link key={s} href={hrefOf({ sastoyanie: s, povarhnost: surface, q })} className="ad-tab" aria-current={state === s ? "page" : undefined} data-try-filter={s} data-count={counts[s]}>
            {tryStateLabel[s]} <span className="ad-muted">({counts[s]})</span>
          </Link>
        ))}
      </nav>

      <form className="ad-filters" method="get" role="search" aria-label={t.filter}>
        {state && <input type="hidden" name="sastoyanie" value={state} />}
        <div className="ad-field ad-field-search">
          <label htmlFor="t-q" className="ad-label">{t.search}</label>
          <input id="t-q" name="q" type="search" defaultValue={q} className="ad-input" autoComplete="off" />
        </div>
        <div className="ad-field">
          <label htmlFor="t-surface" className="ad-label">{t.surface}</label>
          <select id="t-surface" name="povarhnost" defaultValue={surface} className="ad-select">
            <option value="">{t.surfaceAll}</option>
            {SURFACES.map((s) => <option key={s} value={s}>{trySurfaceLabel[s]}</option>)}
          </select>
        </div>
        <div className="ad-filter-actions">
          <button type="submit" className="ad-btn ad-btn-primary">{catalogAdminText.list.apply}</button>
          {(q || surface || state) && <Link href="/admin/vizualizator/produkti" className="ad-link">{catalogAdminText.list.clear}</Link>}
        </div>
      </form>

      <p className="ad-count" aria-live="polite" data-try-total={total}>{t.count(from, to, total)}</p>

      {rows.length === 0 ? (
        <div className="ad-empty"><p>{t.empty}</p></div>
      ) : (
        <table className="ad-table ad-list ad-catalog-list ad-try-list">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">{t.cols.photo}</span></th>
              <th scope="col">{t.cols.variant}</th>
              <th scope="col">{t.cols.surface}</th>
              <th scope="col">{t.cols.auto}</th>
              <th scope="col">{t.cols.reason}</th>
              <th scope="col">{t.cols.decision}</th>
              {canStop && <th scope="col">{t.cols.action}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const note = decision(r, who);
              return (
                <tr key={r.variantId} data-try-state={r.state} data-code={r.code}>
                  <td className="ad-thumb-cell">
                    {r.image ? <Image src={r.image} alt="" width={56} height={56} sizes="56px" className="ad-thumb" /> : <span className="ad-thumb ad-thumb-none">{catalogAdminText.list.noPhoto}</span>}
                  </td>
                  <th scope="row" data-label={t.cols.variant}>
                    <Link href={`/admin/katalog/serii/${r.series.slug}?razdel=varianti&kod=${encodeURIComponent(r.code)}`} className="ad-row-link">{r.name}</Link>
                    <span className="ad-code-hit ad-code">{r.code}</span>
                  </th>
                  <td data-label={t.cols.surface}>{trySurfaceLabel[r.surface]}</td>
                  <td data-label={t.cols.auto}>{r.autoOk ? t.autoOk : t.autoFail}</td>
                  <td data-label={t.cols.reason}>
                    {r.reason ?? <span className="ad-muted">{t.noReason}</span>}
                    {r.state === "check" && <span className="ad-small ad-muted"> {t.needsPhoto}</span>}
                  </td>
                  <td data-label={t.cols.decision}>
                    <span className="ad-chip" data-state={r.state}>{tryStateLabel[r.state]}</span>
                    {note && <span className="ad-small ad-muted"> {note}</span>}
                    {r.stop && <span className="ad-small ad-muted"> „{r.stop.reason}“</span>}
                  </td>
                  {canStop && (
                    <td className="ad-row-action" data-label={t.cols.action}>
                      {r.state === "allowed" && (
                        <ActionForm action={stopTrying} className="ad-form-inline">
                          <input type="hidden" name="kod" value={r.code} />
                          <label className="sr-only" htmlFor={`why-${r.variantId}`}>{t.stopReason}</label>
                          <input id={`why-${r.variantId}`} name="prichina" className="ad-input ad-input-small" placeholder={t.stopReason} maxLength={200} />
                          <Submit kind="quiet">{t.stop}</Submit>
                        </ActionForm>
                      )}
                      {r.stop && !r.brand && (
                        <ActionForm action={resumeTrying} className="ad-form-inline">
                          <input type="hidden" name="kod" value={r.code} />
                          <Submit kind="quiet">{t.resume}</Submit>
                        </ActionForm>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {total > PAGE && (
        <nav className="ad-pager" aria-label={catalogAdminText.list.pages}>
          {page > 1 && <Link href={hrefOf({ sastoyanie: state, povarhnost: surface, q, page: page - 1 })} className="ad-btn ad-btn-quiet">{catalogAdminText.list.prev}</Link>}
          {to < total && <Link href={hrefOf({ sastoyanie: state, povarhnost: surface, q, page: page + 1 })} className="ad-btn ad-btn-quiet">{catalogAdminText.list.next}</Link>}
        </nav>
      )}

      <section className="ad-card" aria-labelledby="brands-title" data-brands>
        <h2 id="brands-title" className="ad-h2">{t.brands.title}</h2>
        <p className="ad-muted">{t.brands.lead}</p>
        {brands.length === 0 ? (
          <p className="ad-muted">{t.brands.none}</p>
        ) : (
          <table className="ad-table ad-table-compact">
            <thead>
              <tr>
                <th scope="col">{t.brands.brand}</th>
                <th scope="col">{t.brands.reason}</th>
                {canBrand && <th scope="col"><span className="sr-only">{t.cols.action}</span></th>}
              </tr>
            </thead>
            <tbody>
              {brands.map((b) => (
                <tr key={b.brand} data-brand={b.brand}>
                  <th scope="row">{b.brand}</th>
                  <td>{b.reason} <span className="ad-small ad-muted">{t.brands.since(showDay(sofiaDay(b.at)))}</span></td>
                  {canBrand && (
                    <td className="ad-row-action">
                      <ActionForm action={liftBrand} className="ad-form-inline">
                        <input type="hidden" name="marka" value={b.brand} />
                        <Submit kind="quiet">{t.brands.lift}</Submit>
                      </ActionForm>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {canBrand ? (
          <ActionForm action={restrictBrand} className="ad-form ad-promo-fields">
            <div className="ad-field">
              <label htmlFor="b-brand" className="ad-label">{t.brands.brand}</label>
              <select id="b-brand" name="marka" className="ad-select" defaultValue="">
                <option value="" disabled>—</option>
                {brandNames.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div className="ad-field">
              <label htmlFor="b-reason" className="ad-label">{t.brands.reason}</label>
              <input id="b-reason" name="prichina" className="ad-input" maxLength={200} />
            </div>
            <div className="ad-form-buttons"><Submit kind="quiet">{t.brands.add}</Submit></div>
          </ActionForm>
        ) : (
          <p className="ad-empty-line">{t.brands.ownerOnly}</p>
        )}
      </section>
    </>
  );
}
