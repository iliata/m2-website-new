import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { adminReviewText as t } from "@/content/admin-review";
import { catalog } from "@/lib/catalog";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { correctionOptions } from "@/lib/catalog/review";
import { answer } from "./actions";
import { LOCAL_ONLY, reviewData } from "./data";

/**
 * Вътрешна страница за прегледа на несигурните данни (преглед В9): data/review/review.csv ред по ред,
 * със снимката и бутони за отговор → data/review/answers.csv. Само на компютъра: на живия сайт е 404,
 * не е в sitemap и не се индексира.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t.title, robots: { index: false, follow: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminReviewPage({ searchParams }: Props) {
  if (!LOCAL_ONLY) notFound();
  const sp = await searchParams;
  const { rows, answers } = await reviewData();
  const total = rows.length;
  const firstOpen = rows.findIndex((r) => !answers.has(r.key)) + 1 || total;
  const n = Math.max(1, Math.min(total + 1, Number(Array.isArray(sp.n) ? sp.n[0] : sp.n) || firstOpen));
  const row = rows[n - 1];

  // снимката и адресът: ключът е item-… (вариант) или адресът на серията
  const tree = new CategoryTree(await catalog.categories());
  const id = row?.key.split("#")[0] ?? "";
  const found = id.startsWith("item-") ? await catalog.getVariant(id) : null;
  const series = found?.series ?? (id ? await catalog.getSeries(id) : null);
  const variant = found?.variant ?? series?.variants[0];
  const image = variant?.images[0];
  const current = row ? answers.get(row.key) : undefined;
  const corrections = row ? correctionOptions(row.key).filter((o) => o.toLowerCase() !== row.proposed.toLowerCase()) : [];

  return (
    <>
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main" className="wrap mt-9 mb-section">
        <h1 className="text-page-title">{t.title}</h1>
        <p className="mt-3 max-w-measure-md text-fg-secondary">{t.lead}</p>

        {!row ? (
          <p className="mt-10">{total ? t.done : t.empty}</p>
        ) : (
          <>
            <p className="mt-8 text-small text-fg-secondary" aria-live="polite">
              {t.progress(n, total, answers.size)}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-10 max-sm:grid-cols-1">
              <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
                {image ? (
                  <Image src={image} alt={[row.series, row.variant].filter(Boolean).join(", ")} fill sizes="(min-width: 700px) 50vw, 100vw" className="object-cover" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-fg-secondary">{t.noPhoto}</span>
                )}
              </div>

              <div className="flex flex-col gap-6" data-bar-hide>
                <div>
                  <p className="text-card font-medium">{row.series}</p>
                  {row.variant && <p className="text-fg-secondary">{row.variant}</p>}
                  {series && (
                    <Link className="lnk mt-2 inline-flex items-center gap-1.5 text-small" href={seriesHref(series, tree, variant)} target="_blank">
                      {t.product} <ArrowIcon />
                    </Link>
                  )}
                </div>
                <dl className="flex flex-col gap-3 rounded-card bg-surface p-6">
                  <div>
                    <dt className="lbl">{row.field}</dt>
                    <dd className="mt-1 text-panel">
                      {t.proposed}: {row.proposed}
                    </dd>
                  </div>
                  {row.reason && (
                    <div>
                      <dt className="text-small text-fg-secondary">{t.why}</dt>
                      <dd className="text-small">{row.reason}</dd>
                    </div>
                  )}
                  {current && (
                    <div>
                      <dt className="text-small text-fg-secondary">{t.current}</dt>
                      <dd className="font-medium">{current}</dd>
                    </div>
                  )}
                </dl>

                <form action={answer} className="flex flex-col gap-4">
                  <input type="hidden" name="key" value={row.key} />
                  <input type="hidden" name="next" value={Math.min(total + 1, n + 1)} />
                  <div className="flex flex-wrap gap-3">
                    <button className="btn btn-p" name="answer" value="да">
                      {t.yes}
                    </button>
                    <button className="btn btn-o" name="answer" value="не">
                      {t.no}
                    </button>
                  </div>
                  {corrections.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <p className="text-small text-fg-secondary">{t.fix}</p>
                      <div className="flex flex-wrap gap-2">
                        {corrections.map((c) => (
                          <button key={c} className="chip" name="answer" value={c}>
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </form>

                <div className="flex flex-wrap gap-3">
                  {n > 1 && (
                    <Link className="btn btn-o" href={`/admin-pregled?n=${n - 1}`}>
                      {t.prev}
                    </Link>
                  )}
                  <Link className="btn btn-o" href={`/admin-pregled?n=${n + 1}`}>
                    {t.skip} <ArrowIcon />
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
