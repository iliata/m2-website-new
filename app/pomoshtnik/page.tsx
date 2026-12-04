import type { Metadata } from "next";
import Link from "next/link";
import { SeriesCard } from "@/components/catalog/SeriesCard";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Finder } from "@/components/home/Finder";
import { ArrowIcon, PhoneIcon } from "@/components/icons";
import { accessoryCategories, catalogText, helperText } from "@/content/catalog";
import { actions, site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { helperResults } from "@/lib/catalog/helper";
import { cardVariant, PAGE_SIZE } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { finderSummary, parseFinder } from "@/lib/finder";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = {
  title: `${helperText.title} — ${site.name}`,
  description: helperText.lead,
  alternates: { canonical: "/pomoshtnik" },
};

/** Помощникът за избор (решение 12, Фаза 3): подходящите подове с ред „защо“, под 6 — „Почти подходящи“. */
export default async function HelperPage({ searchParams }: Props) {
  const params = await searchParams;
  const answers = parseFinder(params);
  const page = Math.max(1, Math.min(50, Number(params.stranitsa) || 1));
  // „Почти подходящи“ имат свои страници (преглед В4: показват се винаги, нищо не изчезва)
  const almostPage = Math.max(1, Math.min(200, Number(params.oshte) || 1));
  const tree = new CategoryTree(await catalog.categories());
  let result: ReturnType<typeof helperResults> | null = null;
  if (answers) {
    // терасата → декинг и трева; другите стаи → подовете без аксесоарите
    const pool = await catalog.listSeries({ sectionId: answers.room === "terasa" ? "outdoor" : "floors" });
    result = helperResults(
      pool.filter((s) => !accessoryCategories.includes(tree.root(s.categoryId)?.slug ?? "")),
      answers,
    );
  }
  const shown = result?.matches.slice(0, page * PAGE_SIZE) ?? [];
  const keep = (skip: string) => new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (typeof v === "string" && k !== skip ? [[k, v]] : [])));
  const moreParams = keep("stranitsa");
  moreParams.set("stranitsa", String(page + 1));
  const almostShown = result?.almost.slice(0, almostPage * PAGE_SIZE) ?? [];
  const almostParams = keep("oshte");
  almostParams.set("oshte", String(almostPage + 1));

  return (
    <>
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main">
        <section className="wrap mt-9 flex flex-wrap items-end justify-between gap-x-14 gap-y-5">
          <div className="flex flex-col gap-3.5">
            <nav aria-label="Път" className="flex flex-wrap items-center gap-2 text-small text-fg-secondary">
              <Link className="lnk font-normal" href="/">
                {catalogText.breadcrumbHome}
              </Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{helperText.title}</span>
            </nav>
            <h1 className="up text-page-title">{helperText.title}</h1>
          </div>
          <p className="up d1 max-w-measure-lg text-fg-secondary">{helperText.lead}</p>
        </section>

        <Finder initial={answers ?? undefined} onPage />

        <section className="wrap mt-16" aria-live="polite">
          {!answers || !result ? (
            <p className="text-fg-secondary">{helperText.start}</p>
          ) : (
            <>
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <h2 className="h2">{helperText.results}</h2>
                  <p className="text-fg-secondary">
                    {helperText.summary} <span className="text-fg">{finderSummary(answers)}</span> · {helperText.resultsNote(result.matches.length)}
                  </p>
                </div>
              </div>
              {shown.length > 0 ? (
                <div className="grid-catalog gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
                  {shown.map(({ series, why }, i) => {
                    const v = cardVariant(series, answers.tone);
                    return <SeriesCard key={series.id} series={series} variant={v} href={seriesHref(series, tree, v)} reason={{ text: why, sure: true }} priority={i < 4} />;
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 rounded-hero bg-wine-soft px-6 py-18 text-center">
                  <p className="text-panel">{helperText.none}</p>
                  <p className="max-w-measure-xl text-fg-secondary">{helperText.noneText}</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <a className="btn btn-p" href={actions.phone.href}>
                      <PhoneIcon /> {site.phone.display}
                    </a>
                  </div>
                </div>
              )}
              {result.matches.length > shown.length && (
                <div className="mt-12 flex justify-center">
                  <Link className="btn btn-o" href={`/pomoshtnik?${moreParams}`} scroll={false}>
                    {helperText.more} <ArrowIcon />
                  </Link>
                </div>
              )}

              {result.almost.length > 0 && (
                <div className="mt-24">
                  <div className="mb-10 flex flex-col gap-2">
                    <h2 className="h2">{helperText.almost}</h2>
                    <p className="max-w-measure-xl text-fg-secondary">{helperText.almostNote}</p>
                  </div>
                  <div className="grid-catalog gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
                    {almostShown.map(({ series, unknown, partial }) => {
                      const v = cardVariant(series, answers.tone);
                      return (
                        <SeriesCard
                          key={series.id}
                          series={series}
                          variant={v}
                          href={seriesHref(series, tree, v)}
                          reason={{ text: helperText.unknown(unknown), sure: false }}
                          unknownNote={partial ? catalogText.partialTag : undefined}
                        />
                      );
                    })}
                  </div>
                  {result.almost.length > almostShown.length && (
                    <div className="mt-12 flex justify-center">
                      <Link className="btn btn-o" href={`/pomoshtnik?${almostParams}`} scroll={false}>
                        {helperText.more} <ArrowIcon />
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
