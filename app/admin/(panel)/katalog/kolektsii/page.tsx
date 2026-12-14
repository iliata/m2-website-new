import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Err, Submit } from "@/components/admin/catalog/ActionForm";
import { Denied } from "@/components/admin/Denied";
import { catalogAdminText } from "@/content/admin-catalog";
import { resolveCollectionReview } from "@/lib/admin/catalog/actions";
import { collectionReviewFor } from "@/lib/admin/catalog/collection-review";
import { requirePage } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Колекции" };
export const dynamic = "force-dynamic";

const t = catalogAdminText.collectionReview;
/** толкова продукта на един екран: всеки е отделна форма */
const SHOWN = 40;

/**
 * „Каталог → Колекции“ (решение № 139): продуктите от Баня без колекция с доказателство. Само собственикът.
 * Всяко решение се публикува и влиза в журнала; правилата и списъкът с имена са в data/collections.json.
 */
export default async function CollectionReviewPage() {
  const { store, denied } = await requirePage("catalog.review", "catalog.collectionReview");
  if (denied) return <Denied />;
  const { queue, options, collections, decided, tree } = await collectionReviewFor(store);
  const shown = queue.slice(0, SHOWN);
  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
          <p data-collection-review-counts data-review={queue.length} data-collections={collections} data-decided={decided}>{t.counts(queue.length, collections, decided)}</p>
        </div>
      </header>
      {!queue.length && <p className="ad-empty-line" data-collection-review-empty>{t.empty}</p>}
      {shown.length > 0 && (
        <section className="ad-card" data-collection-review>
          <ul className="ad-review">
            {shown.map(({ series, reason, brand, candidate }) => {
              // първо колекциите на разпознатата марка
              const own = brand ? options.filter((option) => option.brand === brand) : [];
              const rest = brand ? options.filter((option) => option.brand !== brand) : options;
              return (
                <li key={series.id} data-collection-item={series.slug}>
                  <ActionForm action={resolveCollectionReview} className="ad-review-form">
                    <input type="hidden" name="seriya" value={series.slug} />
                    <p className="ad-review-name">
                      <strong>{series.name}</strong>{" "}
                      <Link href={`/admin/katalog/serii/${series.slug}`} className="ad-link">{t.open}</Link>
                    </p>
                    <dl className="ad-dl ad-dl-tight">
                      <dt>{t.category}</dt>
                      <dd>{tree.get(series.categoryId)?.name ?? ""}</dd>
                      <dt>{t.seen}</dt>
                      <dd>{[t.reasons[reason], brand && t.brand(brand), candidate && t.candidate(candidate)].filter(Boolean).join(" · ") || t.nothing}</dd>
                    </dl>
                    <div className="ad-review-pick">
                      <label className="ad-label" htmlFor={`cr-${series.id}`}>{t.choose}</label>
                      <select id={`cr-${series.id}`} name="kolektsiya" className="ad-input" defaultValue="" aria-describedby={`cr-err-${series.id}`}>
                        <option value="">—</option>
                        {own.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        {rest.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                      <Err name="kolektsiya" id={`cr-err-${series.id}`} />
                    </div>
                    <div className="ad-form-buttons">
                      <Submit name="reshenie" value="assign">{t.save}</Submit>
                      <Submit kind="quiet" name="reshenie" value="none">{t.saveNone}</Submit>
                    </div>
                  </ActionForm>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {queue.length > SHOWN && <p className="ad-muted">{t.more(SHOWN)}</p>}
    </>
  );
}
