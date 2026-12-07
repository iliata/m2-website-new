import { productLayout } from "@/lib/catalog/presentation";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SeriesCard } from "@/components/catalog/SeriesCard";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RevealRoot } from "@/components/home/FrontMotion";
import { ArrowIcon, CheckIcon } from "@/components/icons";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { JsonLd } from "@/components/seo/JsonLd";
import { catalogText } from "@/content/catalog";
import { roomLabels } from "@/content/characteristics";
import { type RoomGroupId, roomGroupAnchors, roomGroups, roomPages, roomPageText as t, roomPhotos, roomsIndex } from "@/content/room-pages";
import { rooms, roomTypeReason } from "@/content/rooms";
import { actions } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { cardVariant } from "@/lib/catalog/query";
import { roomProducts } from "@/lib/catalog/room-page";
import { categoryChain, CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { groupTitle, sampleRoomIds, tryLinkOf } from "@/lib/rooms/picker";
import { breadcrumbLd } from "@/lib/seo";
import "@/styles/front.css";
import "@/styles/pages.css";

type Props = { params: Promise<{ staya: string }> };

export const generateStaticParams = () => rooms.map((r) => ({ staya: r.id }));
export const dynamicParams = false;

const roomOf = (id: string) => rooms.find((r) => r.id === id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const room = roomOf((await params).staya);
  if (!room) return {};
  const page = roomPages[room.id];
  return {
    title: `${page.metaTitle} — ${t.metaSuffix}`,
    description: `${page.lead} ${page.tips[0] ?? ""}`.trim(),
    alternates: { canonical: `/pomeshtenia/${room.id}` },
  };
}

/**
 * Страницата на стаята (полиране, шести кръг, ROOMS_PLAN.md): снимка на производител, какво да имате предвид,
 * продуктите по групи от каталога, визуализаторът и запитването, накрая шоурумът. Празна група не се показва;
 * стая без нито един продукт получава честно съобщение.
 */
export default async function RoomPage({ params }: Props) {
  const room = roomOf((await params).staya);
  if (!room) notFound();
  const page = roomPages[room.id];
  const [all, categories, samples] = await Promise.all([catalog.listSeries(), catalog.categories(), sampleRoomIds()]);
  const tree = new CategoryTree(categories);
  const groups = roomProducts(all, room.id, page.groups, categoryChain(tree), (g) => (g === page.groups[0] ? 8 : 4));
  const photo = roomPhotos[room.id];
  const tryLink = tryLinkOf(room.id, groups, samples);
  // „За хол“ / „Подходящ вид за хола“: само при подовете и навън, където двете нива се смесват
  const withReason = (g: RoomGroupId) => g === "floors" || g === "outdoor";
  const others = rooms.filter((r) => r.id !== room.id);
  const css = (i: number) => ({ "--i": i }) as React.CSSProperties;

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: t.listTitle, href: "/pomeshtenia" },
          { name: room.label, href: `/pomeshtenia/${room.id}` },
        ])}
      />
      <Header />
      <main id="main" className="fx pg rm">
        <RevealRoot />
        <section className="wrap pg-hero rm-room" aria-labelledby="rm-title">
          <div className="pg-hero-copy">
            <nav aria-label="Път" className="rm-crumbs pg-enter">
              <Link prefetch={false} href="/pomeshtenia">{t.listTitle}</Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{room.label}</span>
            </nav>
            <Lines as="h1" id="rm-title" lines={[room.label]} className="fx-title pg-title" />
            <p className="fx-text pg-enter" style={css(1)}>{page.lead}</p>
            {page.tips.length > 0 && (
              <div className="rm-tips pg-enter" style={css(2)}>
                <p className="fx-label">{t.tipsTitle}</p>
                <ul>
                  {page.tips.map((tip) => <li key={tip}><CheckIcon /> <span>{tip}</span></li>)}
                </ul>
              </div>
            )}
            <div className="pg-actions pg-enter" style={css(3)}>
              {tryLink && <Link prefetch={false} href={tryLink.href} className="fx-btn fx-btn-wine">{tryLink.label} <ArrowIcon /></Link>}
              <Link prefetch={false} href={actions.inquiry.href} className={`fx-btn ${tryLink ? "hc-btn-line" : "fx-btn-wine"}`}>{t.offer}</Link>
            </div>
          </div>
          <figure className="ab-photo pg-enter" style={css(1)}>
            {photo && <Image src={photo.tall} alt={photo.alt} fill priority sizes="(max-width: 900px) 92vw, 46vw" quality={65} />}
          </figure>
        </section>

        {groups.length > 1 && (
          <nav className="wrap rm-jump" aria-label={t.jump}>
            {groups.map((g) => (
              <a key={g.id} href={`#${roomGroupAnchors[g.id]}`}>
                {groupTitle(room.id, g.id)} <span>{g.total.toLocaleString("bg-BG")}</span>
              </a>
            ))}
          </nav>
        )}

        {groups.length === 0 && (
          <section className="wrap rm-none">
            <p className="fx-text">{t.empty}</p>
            <Link prefetch={false} href="/produkti" className="fx-link">{t.emptyAction} <ArrowIcon /></Link>
          </section>
        )}

        {groups.map((g, gi) => {
          const more = roomGroups[g.id].all(room.id);
          return (
            <div key={g.id} className="rm-part">
              <section id={roomGroupAnchors[g.id]} className="wrap rm-group" aria-labelledby={`rm-${g.id}`}>
                <div className="rm-group-head">
                  <div>
                    <h2 id={`rm-${g.id}`} className="rm-group-title" data-rv>{groupTitle(room.id, g.id)}</h2>
                    {withReason(g.id) && g.items.some((x) => x.tier === "type") && <p className="rm-group-note" data-rv>{t.order}</p>}
                  </div>
                  <Link prefetch={false} href={more.href} className="fx-link" data-rv>{more.label ?? t.all(g.total)} <ArrowIcon /></Link>
                </div>
                <div className="grid-catalog gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
                  {g.items.map(({ series, tier }, i) => {
                    const v = cardVariant(series);
                    const reason = withReason(g.id) ? { text: tier === "marked" ? t.marked(roomLabels[room.id]) : roomTypeReason(room.id), sure: true } : undefined;
                    return <SeriesCard key={series.id} series={series} variant={v} href={seriesHref(series, tree, v)} reason={reason} priority={gi === 0 && i < 4} layout={productLayout(series, tree)} />;
                  })}
                </div>
              </section>

              {gi === 0 && tryLink && (
                <section className="rm-try" aria-labelledby="rm-try">
                  <div className="wrap rm-try-inner">
                    <div>
                      <p className="fx-label" data-rv>{t.tryBand.label}</p>
                      <Lines id="rm-try" lines={t.tryBand.title} />
                    </div>
                    <div className="rm-try-side" data-rv>
                      <p className="fx-text">{t.tryBand.text}</p>
                      <div className="pg-actions">
                        <Link prefetch={false} href={tryLink.href} className="fx-btn fx-btn-wine">{tryLink.label} <ArrowIcon /></Link>
                        <Link prefetch={false} href={actions.inquiry.href} className="fx-btn hc-btn-line">{t.offer}</Link>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </div>
          );
        })}

        <section className="rm-others" aria-labelledby="rm-others">
          <div className="wrap fx-head">
            <h2 id="rm-others" className="rm-group-title" data-rv>{t.otherRooms}</h2>
            <Link prefetch={false} href="/pomeshtenia" className="fx-link" data-rv>{roomsIndex.pickLabel} <ArrowIcon /></Link>
          </div>
          <div className="fx-rail" data-rv="rise">
            {others.map((r) => {
              const p = roomPhotos[r.id];
              return (
                <Link key={r.id} prefetch={false} href={`/pomeshtenia/${r.id}`} className="fx-room rm-other">
                  <span className="fx-room-photo">{p && <Image src={p.tall} alt={p.alt} fill sizes="(max-width: 760px) 56vw, 20vw" quality={65} />}</span>
                  <span className="fx-room-name">{r.label} <ArrowIcon /></span>
                </Link>
              );
            })}
          </div>
        </section>

        <VisitBand variant="rooms" />
      </main>
      <Footer />
    </>
  );
}
