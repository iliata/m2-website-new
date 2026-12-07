import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { ActionForm, Submit } from "@/components/admin/catalog/ActionForm";
import { catalogAdminText } from "@/content/admin-catalog";
import { bulkApply } from "@/lib/admin/catalog/actions";
import { bulkPlan, isBulkField, listHref, type RawParams } from "@/lib/admin/catalog/rows";
import { bulkFromParams } from "@/lib/admin/catalog/view";
import { requirePage } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Редакция на едро" };

const t = catalogAdminText.bulk;
const SHOWN = 30;

/** Прегледът преди редакция на едро: колко серии се сменят и какво точно (преди → след). Нищо не се записва тук. */
export default async function BulkReviewPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const { store, denied } = await requirePage("catalog.edit", "catalog.bulk.review");
  if (denied) return <Denied />;
  const raw = await searchParams;
  const { view, params, rows, field, made, scope } = await bulkFromParams(store, raw);
  const back = listHref(params);
  const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

  const header = (
    <>
      <nav aria-label="Път" className="ad-crumbs">
        <Link href={back} className="ad-link">← {t.back}</Link>
      </nav>
      <header className="ad-head">
        <h1 className="ad-title">{t.confirmTitle}</h1>
      </header>
    </>
  );

  const problem = "error" in made ? made.error : !rows.length ? t.nonePicked : null;
  if (problem || "error" in made)
    return (
      <>
        {header}
        <div className="ad-empty">
          <p role="alert">{problem}</p>
          <Link href={back} className="ad-btn ad-btn-quiet">{t.back}</Link>
        </div>
      </>
    );

  const plan = bulkPlan(rows, made.patch, view.categories);
  const lines = plan.diffs.flatMap((d) => d.diff.map((x) => ({ ...x, name: d.name, slug: d.slug })));
  const fieldLabel = isBulkField(field) ? t.fields[field] : field;

  return (
    <>
      {header}
      <p className="ad-lead" data-bulk-count={plan.changes.length}>{t.summary(plan.changes.length, fieldLabel)}</p>
      {plan.unchanged > 0 && <p className="ad-muted">{t.unchanged(plan.unchanged)}</p>}
      {plan.changes.length === 0 ? (
        <div className="ad-empty">
          <p>{t.nothing}</p>
          <Link href={back} className="ad-btn ad-btn-quiet">{t.back}</Link>
        </div>
      ) : (
        <>
          <section className="ad-card" aria-labelledby="bulk-diff">
            <h2 id="bulk-diff" className="ad-h2">{t.first(Math.min(SHOWN, lines.length), lines.length)}</h2>
            <table className="ad-table ad-table-compact ad-changes">
              <thead>
                <tr>
                  <th scope="col">{t.cols.series}</th>
                  <th scope="col">{t.cols.field}</th>
                  <th scope="col">{t.cols.before}</th>
                  <th scope="col">{t.cols.after}</th>
                </tr>
              </thead>
              <tbody>
                {lines.slice(0, SHOWN).map((l) => (
                  <tr key={`${l.slug}-${l.label}`}>
                    <th scope="row" data-label={t.cols.series}>{l.name}</th>
                    <td data-label={t.cols.field}>{l.label}</td>
                    <td data-label={t.cols.before} className="ad-diff-before">{l.before}</td>
                    <td data-label={t.cols.after} className="ad-diff-after">{l.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <ActionForm action={bulkApply}>
            {/* същите параметри отиват към сървъра, който смята промяната наново, преди да я запише */}
            {Object.entries({ q: params.q, razdel: params.razdel, kategoria: params.kategoria, marka: params.marka, vidimost: params.vidimost, problem: params.problem, chernova: params.chernova ? "1" : "", obhvat: scope, pole: field })
              .filter(([, v]) => v)
              .map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            {many(raw.stoynost).map((v) => <input key={v} type="hidden" name="stoynost" value={v} />)}
            {scope === "picked" && rows.map((r) => <input key={r.series.id} type="hidden" name="red" value={r.series.id} />)}
            <p className="ad-muted">{t.publishes}</p>
            <div className="ad-form-buttons">
              <Submit>{t.confirm(plan.changes.length)}</Submit>
              <Link href={back} className="ad-link">{t.back}</Link>
            </div>
          </ActionForm>
        </>
      )}
    </>
  );
}
