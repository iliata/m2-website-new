import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SeriesCard } from "@/components/catalog/SeriesCard";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, CheckIcon, CubeIcon, PhoneIcon } from "@/components/icons";
import { JsonLd } from "@/components/seo/JsonLd";
import { catalogText } from "@/content/catalog";
import { roomLabels } from "@/content/characteristics";
import { placeholderImages } from "@/content/placeholder-images";
import { type RoomGroupId, roomGroups, roomPages, roomPageText } from "@/content/room-pages";
import { type RoomId, rooms, roomTypeReason } from "@/content/rooms";
import { actions, site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { cardVariant } from "@/lib/catalog/query";
import { roomProducts } from "@/lib/catalog/room-page";
import { categoryChain, CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { breadcrumbLd } from "@/lib/seo";

type Props = { params: Promise<{ staya: string }> };

export const generateStaticParams = () => rooms.map((r) => ({ staya: r.id }));
export const dynamicParams = false;

/** Стаите, които визуализаторът има като примерни (public/visualizer/rooms) */
const VISUALIZER_ROOMS: RoomId[] = ["hol", "kuhnya", "spalnya"];

const roomOf = (id: string) => rooms.find((r) => r.id === id);

/** Кадърът на стаята: от 3D къщата (public/house/rooms), докато го няма — стаята от визуализатора или къщата */
function roomImage(id: RoomId, label: string) {
  if (existsSync(path.join(process.cwd(), "public/house/rooms", `${id}.jpg`)))
    return { src: `/house/rooms/${id}.jpg`, alt: roomPageText.imageAlt(label), width: 1600, height: 1000 };
  if (VISUALIZER_ROOMS.includes(id)) return { src: `/visualizer/rooms/${id}/beauty.jpg`, alt: roomPageText.imageAlt(label), width: 1600, height: 1000 };
  return placeholderImages.dollhouse;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const room = roomOf((await params).staya);
  if (!room) return {};
  const page = roomPages[room.id];
  return {
    title: `${page.metaTitle} — ${roomPageText.metaSuffix}`,
    description: `${page.lead} ${page.tips[0]}`,
    alternates: { canonical: `/pomeshtenia/${room.id}` },
  };
}

/** Страницата на стаята (Фаза 5, DECISIONS grill-me Фаза 5 №10): кадър, съвети, продуктите по групи, действията. */
export default async function RoomPage({ params }: Props) {
  const room = roomOf((await params).staya);
  if (!room) notFound();
  const page = roomPages[room.id];
  const [all, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
  const tree = new CategoryTree(categories);
  const groups = roomProducts(all, room.id, page.groups, categoryChain(tree), (g) => (g === page.groups[0] ? 8 : 4));
  const image = roomImage(room.id, room.label);
  const titleOf = (g: RoomGroupId) => (g === "walls" && page.wallsTitle ? page.wallsTitle : roomGroups[g].title);
  // „За хол“ / „Подходящ вид за хола“ — само при подовете и навън, където двете нива се смесват
  const withReason = (g: RoomGroupId) => g === "floors" || g === "outdoor";

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: roomPageText.listTitle, href: "/pomeshtenia" },
          { name: room.label, href: `/pomeshtenia/${room.id}` },
        ])}
      />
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
              <Link className="lnk font-normal" href="/pomeshtenia">
                {roomPageText.listTitle}
              </Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{room.label}</span>
            </nav>
            <h1 className="up text-page-title">{room.label}</h1>
          </div>
          <p className="up d1 max-w-measure-lg text-fg-secondary">{page.lead}</p>
        </section>

        <section className="wrap mt-10">
          <div className="relative overflow-hidden rounded-hero bg-house-bg">
            <Image src={image.src} alt={image.alt} width={image.width} height={image.height} priority sizes="(min-width: 1352px) 1264px, 100vw" className="block aspect-room h-auto w-full object-cover" />
          </div>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-x-12 gap-y-6 rounded-card bg-surface px-7 py-6 max-sm:px-5">
            <div className="flex max-w-measure-xl flex-col gap-3">
              <p className="lbl">{roomPageText.tipsTitle}</p>
              <ul className="flex flex-col gap-2.5">
                {page.tips.map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <span className="mt-0.5 flex-none text-wine">
                      <CheckIcon />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:flex-col">
              <Link href={`/pomeshtenia?staya=${room.id}`} className="btn btn-o max-sm:w-full">
                <CubeIcon /> {roomPageText.in3d}
              </Link>
              {VISUALIZER_ROOMS.includes(room.id) && (
                <Link href={`/vizualizator?staya=${room.id}`} className="btn btn-o max-sm:w-full">
                  {roomPageText.tryFloor} <ArrowIcon />
                </Link>
              )}
            </div>
          </div>
        </section>

        {groups.map((g, gi) => (
          <section key={g.id} className={`wrap ${gi === 0 ? "mt-section" : "mt-24"}`}>
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-2">
                <h2 className="h2">{titleOf(g.id)}</h2>
                {withReason(g.id) && g.items.some((x) => x.tier === "type") && <p className="max-w-measure-xl text-fg-secondary">{roomPageText.order}</p>}
              </div>
              <Link href={roomGroups[g.id].all(room.id).href} className="btn btn-o">
                {roomGroups[g.id].all(room.id).label ?? roomPageText.all(g.total)} <ArrowIcon />
              </Link>
            </div>
            <div className="grid-catalog gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
              {g.items.map(({ series, tier }, i) => {
                const v = cardVariant(series);
                const reason = withReason(g.id) ? { text: tier === "marked" ? roomPageText.marked(roomLabels[room.id]) : roomTypeReason(room.id), sure: true } : undefined;
                return <SeriesCard key={series.id} series={series} variant={v} href={seriesHref(series, tree, v)} reason={reason} priority={gi === 0 && i < 4} />;
              })}
            </div>
          </section>
        ))}

        <section className="wrap mt-section">
          <div className="flex flex-col items-center gap-4 rounded-hero bg-wine-soft px-6 py-18 text-center">
            <h2 className="h2">{roomPageText.ctaTitle}</h2>
            <p className="max-w-measure-xl text-fg-secondary">{roomPageText.ctaText}</p>
            <p className="text-fg-secondary">
              {site.showroom.city}, {site.showroom.address}
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-3 max-sm:w-full max-sm:flex-col">
              <Link className="btn btn-p" href={actions.showroom.href}>
                {actions.showroom.label} <ArrowIcon />
              </Link>
              <a className="btn btn-o" href={actions.phone.href}>
                <PhoneIcon /> {site.phone.display}
              </a>
              <Link className="btn btn-o" href={actions.inquiry.href}>
                {actions.inquiry.label}
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
