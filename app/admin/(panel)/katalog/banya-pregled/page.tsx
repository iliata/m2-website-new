import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Err, Submit } from "@/components/admin/catalog/ActionForm";
import { Denied } from "@/components/admin/Denied";
import { catalogAdminText } from "@/content/admin-catalog";
import { resolveBathReview } from "@/lib/admin/catalog/actions";
import { bathReviewFor } from "@/lib/admin/catalog/bath-review";
import { requirePage } from "@/lib/admin/guard";
import type { BathReviewItem } from "@/lib/catalog/bath-review";

export const metadata: Metadata = { title: "Преглед на Баня" };
export const dynamic = "force-dynamic";

const t = catalogAdminText.bathReview;
/** толкова продукта на един екран: всеки е отделна форма */
const SHOWN = 40;

/**
 * Опашката за преглед на Баня (решение № 134): продуктите от „Санитарен фаянс“ без подкатегория и тези, чието име
 * сочи друга. Само собственикът: категориите са негово правило (№ 88). Всяко решение се публикува и влиза в журнала.
 */
export default async function BathReviewPage() {
  const { store, denied } = await requirePage("catalog.review", "catalog.bathReview");
  if (denied) return <Denied />;
  const { queue, children, categories } = await bathReviewFor(store);
  const nameOf = (id: string | undefined) => categories.find((category) => category.id === id)?.name ?? "";
  const kinds: BathReviewItem["kind"][] = ["unplaced", "mismatch"];
  const count = (kind: BathReviewItem["kind"]) => queue.filter((item) => item.kind === kind).length;
  const shown = queue.slice(0, SHOWN);
  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
          <p data-bath-review-counts data-unplaced={count("unplaced")} data-mismatch={count("mismatch")}>{t.counts(count("unplaced"), count("mismatch"))}</p>
        </div>
      </header>
      {!queue.length && <p className="ad-empty-line" data-bath-review-empty>{t.empty}</p>}
      {kinds.map((kind) => {
        const items = shown.filter((item) => item.kind === kind);
        if (!items.length) return null;
        return (
          <section key={kind} className="ad-card" aria-labelledby={`br-${kind}`} data-bath-review={kind}>
            <h2 className="ad-h2" id={`br-${kind}`}>{t.kinds[kind]}</h2>
            <p className="ad-muted">{t.kindHelp[kind]}</p>
            <ul className="ad-review">
              {items.map((item) => (
                <li key={item.id} data-bath-item={item.slug}>
                  <ActionForm action={resolveBathReview} className="ad-review-form">
                    <input type="hidden" name="seriya" value={item.slug} />
                    <p className="ad-review-name">
                      <strong>{item.name}</strong>{" "}
                      <Link href={`/admin/katalog/serii/${item.slug}`} className="ad-link">{t.open}</Link>
                    </p>
                    <dl className="ad-dl ad-dl-tight">
                      <dt>{t.now}</dt>
                      <dd>{kind === "unplaced" ? t.parent : nameOf(item.categoryId)}</dd>
                      <dt>{t.suggestion}</dt>
                      <dd data-bath-suggestion={item.suggestedId ?? ""}>{item.suggestedId ? <>{nameOf(item.suggestedId)} <span className="ad-muted">({t.evidence(item.evidence ?? "")})</span></> : t.noSuggestion}</dd>
                    </dl>
                    <div className="ad-review-pick">
                      <label className="ad-label" htmlFor={`br-cat-${item.id}`}>{t.choose}</label>
                      <select id={`br-cat-${item.id}`} name="categoryId" className="ad-input" defaultValue={item.suggestedId ?? ""} aria-describedby={`br-err-${item.id}`}>
                        <option value="">—</option>
                        {children.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                      </select>
                      <Err name="categoryId" id={`br-err-${item.id}`} />
                    </div>
                    <div className="ad-form-buttons">
                      {item.suggestedId && <Submit name="reshenie" value="accept">{t.accept}</Submit>}
                      <Submit kind={item.suggestedId ? "quiet" : "primary"} name="reshenie" value="choose">{t.save}</Submit>
                      <Submit kind="quiet" name="reshenie" value="keep">{t.keep}</Submit>
                    </div>
                  </ActionForm>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {queue.length > SHOWN && <p className="ad-muted">{t.more(SHOWN)}</p>}
    </>
  );
}
