import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CompareButton, CompareTray } from "@/components/catalog/CompareControls";
import { HeartButton } from "@/components/HeartButton";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RevealRoot } from "@/components/home/FrontMotion";
import { ArrowIcon, CheckIcon, SearchIcon } from "@/components/icons";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { helperPage as t } from "@/content/discovery";
import { frontRooms } from "@/content/front";
import { rooms, type RoomId } from "@/content/rooms";
import { catalog } from "@/lib/catalog";
import { budgetsForKind, catalogLink, discoveryHref, discoveryKinds, discoveryMaterial, discoveryName, discoverySize, kindsForRoom, looks, looksForKind, parseDiscovery, shortlist, discoveryScope } from "@/lib/catalog/discovery";
import { priceText, variantName } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { visualizerFloors } from "@/lib/catalog/visualizer";
import { studioSurface } from "@/lib/visualizer/studio-catalog";
import { pageMetadata } from "@/lib/content/seo";
import "@/styles/front.css";
import "@/styles/pages.css";
import "@/styles/discovery.css";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/pomoshtnik");

const featuredRooms: RoomId[] = ["banya", "hol", "kuhnya", "spalnya", "koridor", "terasa", "kabinet"];
const no = (n: number) => String(n).padStart(2, "0");
const css = (vars: Record<string, string | number>) => vars as React.CSSProperties;

export default async function DiscoveryPage({ searchParams }: Props) {
  const choice = parseDiscovery(await searchParams);
  const { room, kind } = choice;
  const roomName = rooms.find((item) => item.id === room)?.label;
  const ready = room && kind
    ? await Promise.all([catalog.listSeries(discoveryScope(kind)), catalog.categories(), kind === "floors" ? visualizerFloors() : []])
    : undefined;
  const tree = ready ? new CategoryTree(ready[1]) : undefined;
  const floorIds = new Set(ready?.[2].map(({ variant }) => variant.id));
  // какво може да се пробва на снимка: подовете над прага на визуализатора, иначе стените, вратите и санитарията от студиото
  const tryable = new Set(kind === "floors" ? floorIds : ready?.[0].flatMap(({ variants }) => variants).filter((variant) => studioSurface(variant, "", false)).map(({ id }) => id));
  const result = ready && tree ? shortlist(ready[0], tree, choice, tryable) : undefined;
  const stage = kind ? "results" : room ? "kind" : "room";
  const step = { room: 1, kind: 2, results: 3 }[stage];

  return (
    <>
      <Header />
      <main id="main" className="fx pg dv">
        <RevealRoot />
        <section className="wrap dv-hero" aria-labelledby="dv-title">
          <div className="dv-hero-copy">
            <p className="fx-label pg-enter">{t.label}</p>
            <Lines as="h1" id="dv-title" lines={t.title[stage]} className="fx-title pg-title" />
          </div>
          <div className="dv-hero-side">
            <p className="fx-text pg-enter" style={css({ "--i": 2 })}>{t.lead[stage]}</p>
          </div>

          {/* Стъпките: лентата отгоре се допълва плавно от предишната до текущата стъпка */}
          <nav className="dv-steps pg-enter" style={css({ "--i": 3, "--dv-from": (step - 1) / 3, "--dv-to": step / 3 })} aria-label={t.steps.label}>
            <Link href="/pomoshtnik" className="dv-step" data-done={room ? "" : undefined} aria-current={!room ? "step" : undefined}>
              <span className="dv-step-no" aria-hidden="true">{room ? <CheckIcon /> : no(1)}</span>
              <span className="dv-step-text">{t.steps.room}{roomName && <small> {roomName}</small>}</span>
            </Link>
            {room
              ? <Link href={discoveryHref({ room })} className="dv-step" data-done={kind ? "" : undefined} aria-current={!kind ? "step" : undefined}>
                <span className="dv-step-no" aria-hidden="true">{kind ? <CheckIcon /> : no(2)}</span>
                <span className="dv-step-text">{t.steps.kind}{kind && <small> {discoveryKinds[kind].label}</small>}</span>
              </Link>
              : <span className="dv-step"><span className="dv-step-no" aria-hidden="true">{no(2)}</span><span className="dv-step-text">{t.steps.kind}</span></span>}
            <span className="dv-step" aria-current={kind ? "step" : undefined}>
              <span className="dv-step-no" aria-hidden="true">{no(3)}</span>
              <span className="dv-step-text">{t.steps.results}</span>
            </span>
          </nav>
        </section>

        <div className="wrap discovery dv-body">
          {!room && <div className="discovery-rooms dv-rooms">
            {featuredRooms.map((id, index) => {
              const item = rooms.find((entry) => entry.id === id)!;
              return <Link key={item.id} className="dv-room" href={discoveryHref({ room: item.id })} data-rv style={css({ "--i": index })}>
                <span className="dv-room-photo"><Image fill src={frontRooms.photos[id].src} alt="" quality={65} sizes={index < 2 || index > 4 ? "(max-width: 700px) 92vw, 46vw" : "(max-width: 700px) 46vw, 30vw"} /></span>
                <span className="dv-room-name"><strong>{item.label}</strong><span className="dv-go"><ArrowIcon /></span></span>
              </Link>;
            })}
          </div>}

          {room && !kind && <div className="dv-kinds">
            {kindsForRoom(room).map((id, index) => {
              const item = discoveryKinds[id];
              return <Link key={id} href={discoveryHref({ room, kind: id })} className="discovery-kind dv-kind" data-rv style={css({ "--i": index })}>
                <span className="dv-kind-no" aria-hidden="true">{no(index + 1)}</span>
                <strong>{item.label}</strong>
                <small>{item.note}</small>
                <span className="dv-go"><ArrowIcon /></span>
              </Link>;
            })}
          </div>}

          {room && kind && result && tree && <>
            {looksForKind(kind).length > 0 && <section aria-labelledby="discovery-preferences" className="dv-filters pg-enter" style={css({ "--i": 4 })}>
              <h2 id="discovery-preferences">{t.filters.title} <small>{t.filters.optional}</small></h2>
              <nav aria-label={t.filters.looks} className="dv-chips">
                <Link prefetch={false} href={discoveryHref({ ...choice, look: undefined })} aria-current={!choice.look ? "true" : undefined}>{t.filters.allLooks}</Link>
                {looksForKind(kind).map((id) => <Link key={id} href={discoveryHref({ ...choice, look: id })} aria-current={choice.look === id ? "true" : undefined}>
                  <span aria-hidden="true" style={{ backgroundColor: looks[id].swatch }} />{looks[id].label}
                </Link>)}
              </nav>
              <details className="dv-more" open={!!choice.budget || choice.needs.length > 0}>
                <summary><span>{kind === "floors" ? t.filters.more.floors : t.filters.more.other}</span><span className="dv-more-icon" aria-hidden="true" /></summary>
                <div className="dv-more-body">
                  {budgetsForKind(kind).length > 0 && <nav aria-label={t.filters.budget} className="dv-chips">
                    <Link prefetch={false} href={discoveryHref({ ...choice, budget: undefined })} aria-current={!choice.budget ? "true" : undefined}>{t.filters.anyBudget}</Link>
                    {budgetsForKind(kind).map((budget) => <Link key={budget} href={discoveryHref({ ...choice, budget })} aria-current={choice.budget === budget ? "true" : undefined}>{t.filters.upTo(budget)}</Link>)}
                  </nav>}
                  {kind === "floors" && <nav aria-label={t.filters.conditions} className="dv-chips">
                    <Link prefetch={false} href={discoveryHref({ ...choice, needs: choice.needs.includes("heating") ? choice.needs.filter((need) => need !== "heating") : [...choice.needs, "heating"] })} aria-current={choice.needs.includes("heating") ? "true" : undefined}>{t.filters.heating}</Link>
                    <Link prefetch={false} href={discoveryHref({ ...choice, needs: choice.needs.includes("water") ? choice.needs.filter((need) => need !== "water") : [...choice.needs, "water"] })} aria-current={choice.needs.includes("water") ? "true" : undefined}>{t.filters.water}</Link>
                    {choice.needs.length > 0 && <Link prefetch={false} href={discoveryHref({ ...choice, needs: [] })} className="dv-chip-clear">{t.filters.clearNeeds}</Link>}
                  </nav>}
                </div>
              </details>
            </section>}

            <section aria-labelledby="discovery-results" className="discovery-results dv-results">
              <div className="dv-results-head">
                <div>
                  <h2 id="discovery-results">{result.items.length ? t.results.count(result.items.length) : t.results.none}</h2>
                  {result.items.length > 0 && <p>{roomName} · {discoveryKinds[kind].label}{choice.look ? ` · ${looks[choice.look].label}` : ""}{choice.budget ? ` · ${t.filters.upTo(choice.budget)}` : ""}</p>}
                </div>
                <Link href={catalogLink(choice)} className={result.items.length ? "fx-btn fx-btn-wine" : "fx-link"}>{t.results.catalog} <ArrowIcon /></Link>
              </div>
              {result.items.length ? <div className="dv-grid">
                {result.items.map(({ series, variant, why }, index) => {
                  const href = seriesHref(series, tree, variant);
                  const name = variantName(series, variant);
                  const context = [kind === "floors" && discoveryMaterial(series), discoverySize(series, variant, kind)].filter(Boolean).join(" · ");
                  const surface = studioSurface(variant, tree.root(series.categoryId)?.id ?? "", floorIds.has(variant.id));
                  return <article className="discovery-result dv-card" key={series.id} data-kind={kind} data-rv style={css({ "--i": index % 4 })}>
                    <Link href={href} className="dv-card-photo" aria-label={name}>
                      {variant.images[0] ? <Image fill src={variant.images[0]} alt="" loading={index < 2 ? "eager" : "lazy"} sizes="(max-width: 700px) 46vw, (max-width: 1100px) 31vw, 24vw" /> : <span>{t.results.noPhoto}</span>}
                    </Link>
                    <div className="discovery-result-copy dv-card-copy">
                      <h3><Link href={href}>{discoveryName(series, variant, kind)}</Link></h3>
                      <strong className="dv-price">{variant.price ? priceText(variant.price) : t.results.noPrice}</strong>
                      {context && <p>{context}</p>}
                      {why.length > 0 && <p className="dv-why">{why.join(" · ")}</p>}
                      {/* последният ред е еднакъв във всички карти: сравнение и проба на снимка, ако моделът е във визуализатора, иначе продуктът */}
                      <div className="dv-card-actions">
                        <CompareButton kind={kind} id={variant.id} name={name} />
                        <HeartButton variant="link" product={{ variantId: variant.id, name: series.name, colorName: variant.colorName, code: variant.code, href, image: variant.images[0] }} />
                        {surface
                          ? <Link className="discovery-try dv-try" href={`/vizualizator?material=${variant.id}#snimka`}>{t.results.tryPhoto} <ArrowIcon /></Link>
                          : <Link className="discovery-try dv-try" href={href}>{t.results.seeProduct} <ArrowIcon /></Link>}
                      </div>
                    </div>
                  </article>;
                })}
              </div> : <div className="dv-empty">
                <p>{t.results.emptyText}</p>
                <Link className="fx-btn fx-btn-wine" href={discoveryHref({ room, kind })}>{t.results.reset} <ArrowIcon /></Link>
              </div>}
            </section>
          </>}

          <div className="dv-expert" data-rv>
            <div><h2>{t.expert.title}</h2><p>{t.expert.text}</p></div>
            <form className="dv-search" action="/tarsene" role="search">
              <SearchIcon />
              <input type="search" name="q" required aria-label={t.expert.field} placeholder={t.expert.placeholder} />
              <button type="submit" aria-label={t.expert.submit}><ArrowIcon /></button>
            </form>
          </div>
          <CompareTray returnTo={discoveryHref(choice)} />
        </div>

        <VisitBand variant="helper" />
      </main>
      <Footer />
    </>
  );
}
