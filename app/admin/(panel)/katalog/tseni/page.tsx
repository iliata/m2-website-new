import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { ActionForm, Submit } from "@/components/admin/catalog/ActionForm";
import { PromoForm } from "@/components/admin/catalog/Widgets";
import { catalogAdminText, promoStateLabel } from "@/content/admin-catalog";
import { stopPromotion } from "@/lib/admin/catalog/actions";
import { variantByCode } from "@/lib/admin/catalog/promo-rules";
import { showDay } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { sourceCatalog } from "@/lib/catalog";
import { money } from "@/lib/catalog/query";
import { promoState, sofiaToday, type PromoState } from "@/lib/catalog/site-fields";

export const metadata: Metadata = { title: "Цени и промоции" };

const t = catalogAdminText.promo;
const STATES: PromoState[] = ["active", "upcoming", "finished"];

export default async function PromotionsPage() {
  const { user, store, denied } = await requirePage("catalog.read", "catalog.promotions");
  if (denied) return <Denied />;
  const [promotions, all] = await Promise.all([store.catalog.promotions(), sourceCatalog.listSeries()]);
  const today = sofiaToday();
  const canManage = can(user.role, "promotions.manage");
  const sourcePromos = all.reduce((n, s) => n + s.variants.filter((v) => v.isPromo).length, 0);
  const groups = Object.fromEntries(STATES.map((s) => [s, promotions.filter((p) => promoState(p, today) === s).sort((a, b) => a.startsOn.localeCompare(b.startsOn))])) as Record<PromoState, typeof promotions>;

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
      </header>

      {canManage ? (
        <section className="ad-card" aria-labelledby="promo-new">
          <h2 id="promo-new" className="ad-h2">{t.newTitle}</h2>
          <PromoForm today={today} />
        </section>
      ) : (
        <p className="ad-empty-line">{catalogAdminText.readOnly}</p>
      )}

      {STATES.map((state) => (
        <section key={state} className="ad-card" aria-labelledby={`promo-${state}`} data-promo-state={state}>
          <h2 id={`promo-${state}`} className="ad-h2">{promoStateLabel[state]} <span className="ad-muted">({groups[state].length})</span></h2>
          {groups[state].length === 0 ? (
            <p className="ad-muted">{t.empty[state]}</p>
          ) : (
            <table className="ad-table ad-list">
              <thead>
                <tr>
                  <th scope="col">{t.cols.variant}</th>
                  <th scope="col">{t.cols.code}</th>
                  <th scope="col">{t.cols.base}</th>
                  <th scope="col">{t.cols.promo}</th>
                  <th scope="col">{t.cols.period}</th>
                  {canManage && state !== "finished" && <th scope="col"><span className="sr-only">{t.cols.action}</span></th>}
                </tr>
              </thead>
              <tbody>
                {groups[state].map((p) => {
                  const unit = p.unit ? `/${p.unit}` : "";
                  const hit = variantByCode(all, p.code);
                  return (
                    <tr key={p.id}>
                      <th scope="row" data-label={t.cols.variant}>
                        {hit ? <Link href={`/admin/katalog/serii/${hit.series.slug}?razdel=varianti&kod=${encodeURIComponent(p.code)}`} className="ad-row-link">{p.variantName}</Link> : p.variantName}
                      </th>
                      <td data-label={t.cols.code} className="ad-code">{p.code}</td>
                      <td data-label={t.cols.base}>{money(p.baseAmount)} €{unit}</td>
                      <td data-label={t.cols.promo}>{money(p.price)} €{unit}</td>
                      <td data-label={t.cols.period}>
                        {t.period(showDay(p.startsOn), showDay(p.endsOn))}
                        {p.stoppedAt && <span className="ad-small ad-muted"> ({t.stoppedEarly(showDay(sofiaToday(new Date(p.stoppedAt))))})</span>}
                      </td>
                      {canManage && state !== "finished" && (
                        <td className="ad-row-action">
                          <ActionForm action={stopPromotion} className="ad-form-inline">
                            <input type="hidden" name="promotsia" value={p.id} />
                            <Submit kind="quiet">{t.stop}</Submit>
                          </ActionForm>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      ))}
      {sourcePromos > 0 && <p className="ad-muted">{t.sourcePromos(sourcePromos)}</p>}
    </>
  );
}
