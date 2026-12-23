import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CompareTray } from "@/components/catalog/CompareControls";
import { FinderResults } from "@/components/discovery/FinderResults";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RevealRoot } from "@/components/home/FrontMotion";
import { ArrowIcon, CheckIcon, SearchIcon } from "@/components/icons";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { helperPage as t } from "@/content/discovery";
import { frontRooms } from "@/content/front";
import { rooms, type RoomId } from "@/content/rooms";
import { catalog } from "@/lib/catalog";
import { discoveryHref, discoveryKinds, kindsForRoom, parseDiscovery, shortlist, discoveryScope, type DiscoveryChoice } from "@/lib/catalog/discovery";
import { finderCard } from "@/lib/catalog/lookup-build";
import { CategoryTree } from "@/lib/catalog/routes";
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
  // сървърът чете само помещението и вида: предпочитанията (вкус, бюджет, условия) се прилагат в браузъра от готовите
  // подбори (components/discovery/FinderResults.tsx, DECISIONS.md № 146), затова страницата е една за всяка двойка
  const { room, kind } = parseDiscovery(await searchParams);
  const choice: DiscoveryChoice = { room, kind, needs: [] };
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
            <Link prefetch={false} href="/pomoshtnik" className="dv-step" data-done={room ? "" : undefined} aria-current={!room ? "step" : undefined}>
              <span className="dv-step-no" aria-hidden="true">{room ? <CheckIcon /> : no(1)}</span>
              <span className="dv-step-text">{t.steps.room}{roomName && <small> {roomName}</small>}</span>
            </Link>
            {room
              ? <Link prefetch={false} href={discoveryHref({ room })} className="dv-step" data-done={kind ? "" : undefined} aria-current={!kind ? "step" : undefined}>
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
              return <Link prefetch={false} key={item.id} className="dv-room" href={discoveryHref({ room: item.id })} data-rv style={css({ "--i": index })}>
                <span className="dv-room-photo"><Image fill src={frontRooms.photos[id].src} alt="" quality={65} sizes={index < 2 || index > 4 ? "(max-width: 700px) 92vw, 46vw" : "(max-width: 700px) 46vw, 30vw"} /></span>
                <span className="dv-room-name"><strong>{item.label}</strong><span className="dv-go"><ArrowIcon /></span></span>
              </Link>;
            })}
          </div>}

          {room && !kind && <div className="dv-kinds">
            {kindsForRoom(room).map((id, index) => {
              const item = discoveryKinds[id];
              return <Link prefetch={false} key={id} href={discoveryHref({ room, kind: id })} className="discovery-kind dv-kind" data-rv style={css({ "--i": index })}>
                <span className="dv-kind-no" aria-hidden="true">{no(index + 1)}</span>
                <strong>{item.label}</strong>
                <small>{item.note}</small>
                <span className="dv-go"><ArrowIcon /></span>
              </Link>;
            })}
          </div>}

          {room && kind && result && tree && <FinderResults room={room} kind={kind} roomName={roomName} initial={result.items.map((pick) => ({
            card: finderCard(pick, kind, tree, !!studioSurface(pick.variant, tree.root(pick.series.categoryId)?.id ?? "", floorIds.has(pick.variant.id))),
            why: pick.why,
          }))} />}

          <div className="dv-expert" data-rv>
            <div><h2>{t.expert.title}</h2><p>{t.expert.text}</p></div>
            <form className="dv-search" action="/tarsene" role="search">
              <SearchIcon />
              <input type="search" name="q" required aria-label={t.expert.field} placeholder={t.expert.placeholder} />
              <button type="submit" aria-label={t.expert.submit}><ArrowIcon /></button>
            </form>
          </div>
          {!(room && kind) && <CompareTray returnTo={discoveryHref(choice)} />}
        </div>

        <VisitBand variant="helper" />
      </main>
      <Footer />
    </>
  );
}
