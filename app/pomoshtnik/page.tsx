import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { InteriorPage } from "@/components/retail/InteriorPage";
import { CompareButton, CompareTray } from "@/components/catalog/CompareControls";
import { ArrowIcon, SearchIcon } from "@/components/icons";
import { rooms } from "@/content/rooms";
import { catalog } from "@/lib/catalog";
import { budgetsForKind, catalogLink, discoveryHref, discoveryKinds, discoveryMaterial, discoveryName, discoverySize, kindsForRoom, looks, looksForKind, parseDiscovery, shortlist } from "@/lib/catalog/discovery";
import { priceText, variantName } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { visualizerFloors } from "@/lib/catalog/visualizer";
import { studioSurface } from "@/lib/visualizer/studio-catalog";
import "@/styles/discovery.css";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = {
  title: "Намерете подходящи продукти | М2 Флорингс",
  description: "Изберете помещение и вижте кратък подбор на продукти за вашия ремонт.",
  alternates: { canonical: "/pomoshtnik" },
};

const featuredRooms = ["banya", "hol", "kuhnya", "spalnya", "koridor", "terasa", "kabinet"];

export default async function DiscoveryPage({ searchParams }: Props) {
  const choice = parseDiscovery(await searchParams);
  const { room, kind } = choice;
  const roomName = rooms.find((item) => item.id === room)?.label;
  const ready = room && kind
    ? await Promise.all([catalog.listSeries(), catalog.categories(), kind === "floors" ? visualizerFloors() : []])
    : undefined;
  const tree = ready ? new CategoryTree(ready[1]) : undefined;
  const floorIds = new Set(ready?.[2].map(({ variant }) => variant.id));
  // какво може да се пробва на снимка: подовете над прага на визуализатора, иначе стените, вратите и санитарията от студиото
  const tryable = new Set(kind === "floors" ? floorIds : ready?.[0].flatMap(({ variants }) => variants).filter((variant) => studioSurface(variant, "", false)).map(({ id }) => id));
  const result = ready && tree ? shortlist(ready[0], tree, choice, tryable) : undefined;

  return <InteriorPage title={kind ? "Вашият подбор" : room ? "Какво искате да смените?" : "За коя стая избирате?"} eyebrow="Помощник за избор">
    <div className="discovery">
      <nav className="discovery-steps" aria-label="Стъпки в помощника">
        <Link href="/pomoshtnik" aria-current={!room ? "step" : undefined}>Стая{roomName && <span>{roomName}</span>}</Link>
        {room
          ? <Link href={discoveryHref({ room })} aria-current={!kind ? "step" : undefined}>Какво търсите{kind && <span>{discoveryKinds[kind].label}</span>}</Link>
          : <span>Какво търсите</span>}
        <span aria-current={kind ? "step" : undefined}>Подбор</span>
      </nav>

      {!room && <>
        <p className="discovery-intro">Изберете стаята и какво ще сменяте. Ще ви покажем кратък списък, с който да започнете.</p>
        <div className="discovery-choices discovery-rooms">
          {featuredRooms.map((id) => {
            const item = rooms.find((entry) => entry.id === id)!;
            return <Link key={item.id} className="discovery-choice" href={discoveryHref({ room: item.id })}>
              <span className="discovery-choice-image"><Image fill src={`/house/rooms/${item.id}.jpg`} alt="" sizes="(max-width: 700px) 48vw, 25vw" /></span>
              <strong>{item.label}</strong><ArrowIcon />
            </Link>;
          })}
        </div>
      </>}

      {room && !kind && <>
        <p className="discovery-intro">Изберете един вид продукт. Можете да се върнете за друг избор от същата стая.</p>
        <div className="discovery-choices">
          {kindsForRoom(room).map((id) => {
            const item = discoveryKinds[id];
            return <Link key={id} href={discoveryHref({ room, kind: id })} className="discovery-choice discovery-kind">
              <strong>{item.label}</strong><ArrowIcon /><small>{item.note}</small>
            </Link>;
          })}
        </div>
      </>}

      {room && kind && result && tree && <>
        {looksForKind(kind).length > 0 && <section aria-labelledby="discovery-preferences" className="discovery-filters">
          <h2 id="discovery-preferences">Уточнете избора <small>по желание</small></h2>
          {looksForKind(kind).length > 0 && <nav aria-label="Външен вид">
            <Link href={discoveryHref({ ...choice, look: undefined })} aria-current={!choice.look ? "true" : undefined}>Всички тонове</Link>
            {looksForKind(kind).map((id) => <Link key={id} href={discoveryHref({ ...choice, look: id })} aria-current={choice.look === id ? "true" : undefined}>
              <span aria-hidden="true" style={{ backgroundColor: looks[id].swatch }} />{looks[id].label}
            </Link>)}
          </nav>}
          <details className="discovery-more-filters" open={!!choice.budget || choice.needs.length > 0}>
            <summary>{kind === "floors" ? "Бюджет и условия в стаята" : "Бюджет"}</summary>
          {budgetsForKind(kind).length > 0 && <nav aria-label="Бюджет на квадратен метър">
            <Link href={discoveryHref({ ...choice, budget: undefined })} aria-current={!choice.budget ? "true" : undefined}>Всяка цена</Link>
            {budgetsForKind(kind).map((budget) => <Link key={budget} href={discoveryHref({ ...choice, budget })} aria-current={choice.budget === budget ? "true" : undefined}>До {budget} €/м²</Link>)}
          </nav>}
          {kind === "floors" && <nav aria-label="Условия в стаята">
            <Link href={discoveryHref({ ...choice, needs: choice.needs.includes("heating") ? choice.needs.filter((need) => need !== "heating") : [...choice.needs, "heating"] })} aria-current={choice.needs.includes("heating") ? "true" : undefined}>Имам подово отопление</Link>
            <Link href={discoveryHref({ ...choice, needs: choice.needs.includes("water") ? choice.needs.filter((need) => need !== "water") : [...choice.needs, "water"] })} aria-current={choice.needs.includes("water") ? "true" : undefined}>Има влага</Link>
            {choice.needs.length > 0 && <Link href={discoveryHref({ ...choice, needs: [] })}>Махнете условията</Link>}
          </nav>}
          </details>
        </section>}

        <section aria-labelledby="discovery-results" className="discovery-results">
          <div className="discovery-heading">
            <div><h2 id="discovery-results">{result.items.length ? `${result.items.length} предложения за начало` : "Няма потвърдени предложения за този избор"}</h2>
              {result.items.length > 0 && <p>{roomName} · {discoveryKinds[kind].label}{choice.look ? ` · ${looks[choice.look].label}` : ""}{choice.budget ? ` · До ${choice.budget} €/м²` : ""}</p>}</div>
            <Link href={catalogLink(choice)} className="m2-text-link">Към подробния каталог <ArrowIcon /></Link>
          </div>
          {result.items.length ? <div className="discovery-results-grid">
            {result.items.map(({ series, variant, why }, index) => {
              const href = seriesHref(series, tree, variant);
              const name = variantName(series, variant);
              const context = [kind === "floors" && discoveryMaterial(series), discoverySize(series, variant, kind)].filter(Boolean).join(" · ");
              const surface = studioSurface(variant, tree.root(series.categoryId)?.id ?? "", floorIds.has(variant.id));
              return <article className="discovery-result" key={series.id} data-kind={kind}>
                <Link href={href} className="discovery-result-photo" aria-label={name}>
                  {variant.images[0] ? <Image fill src={variant.images[0]} alt="" loading={index < 2 ? "eager" : "lazy"} sizes="(max-width: 700px) 47vw, 25vw" /> : <span>Снимка при запитване</span>}
                </Link>
                <div className="discovery-result-copy">
                  <h3><Link href={href}>{discoveryName(series, variant, kind)}</Link></h3>
                  <strong>{variant.price ? priceText(variant.price) : "Цена при запитване"}</strong>
                  {context && <p>{context}</p>}
                  {why.length > 0 && <p>{why.join(" · ")}</p>}
                  <CompareButton kind={kind} id={variant.id} name={name} />
                  {/* последният ред е еднакъв във всички карти: проба на снимка, ако моделът е във визуализатора, иначе продуктът */}
                  {surface
                    ? <Link className="discovery-try" href={`/vizualizator?material=${variant.id}#snimka`}>Пробвайте на снимка <ArrowIcon /></Link>
                    : <Link className="discovery-try" href={href}>Вижте продукта <ArrowIcon /></Link>}
                </div>
              </article>;
            })}
          </div> : <div className="discovery-empty">
            <p>За тези условия данните са ограничени. Премахнете уточнение или прегледайте каталога и попитайте за точния модел.</p>
            <Link className="btn btn-p" href={discoveryHref({ room, kind })}>Покажете без уточнения</Link>
          </div>}
        </section>
      </>}

      <div className="discovery-expert">
        <div><h2>Знаете модела или кода?</h2><p>Потърсете го в целия каталог.</p></div>
        <form className="m2-inline-search" action="/tarsene" role="search">
          <input type="search" name="q" required aria-label="Код или име на продукт" placeholder="Например: продуктов код" />
          <button type="submit" aria-label="Търсете"><SearchIcon /></button>
        </form>
      </div>
      <CompareTray returnTo={discoveryHref(choice)} />
    </div>
  </InteriorPage>;
}
