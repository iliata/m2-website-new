import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { HouseBlock } from "@/components/house3d/HouseBlock";
import { ArrowIcon } from "@/components/icons";
import { JsonLd } from "@/components/seo/JsonLd";
import { catalogText } from "@/content/catalog";
import { roomPages, roomPageText } from "@/content/room-pages";
import { type RoomId, roomProductsHref, rooms } from "@/content/rooms";
import { breadcrumbLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: `${roomPageText.listTitle}: подове, стени и врати за всяка стая — ${roomPageText.metaSuffix}`,
  description: roomPageText.listLead,
  alternates: { canonical: "/pomeshtenia" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * „Помещения“ (Фаза 5, DECISIONS grill-me Фаза 5 №12): къщата на цял екран + списък на седемте стаи.
 * ?staya=<стая> („Вижте стаята в 3D“) отваря къщата приближена в тази стая.
 */
export default async function RoomsPage({ searchParams }: Props) {
  const raw = (await searchParams).staya;
  const staya = rooms.find((r) => r.id === (Array.isArray(raw) ? raw[0] : raw))?.id as RoomId | undefined;
  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: roomPageText.listTitle, href: "/pomeshtenia" },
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
              <span aria-current="page">{roomPageText.listTitle}</span>
            </nav>
            <h1 className="up text-page-title">{roomPageText.listTitle}</h1>
          </div>
          <p className="up d1 max-w-measure-lg text-fg-secondary">{roomPageText.listLead}</p>
        </section>

        <section className="wrap mt-10" aria-label={roomPageText.listTitle}>
          <HouseBlock mode="full" initialRoom={staya} zoomed={!!staya} />
        </section>

        <section className="wrap mt-section" aria-labelledby="all-rooms">
          <h2 id="all-rooms" className="h2 mb-10">
            {roomPageText.roomsHeading}
          </h2>
          <ul className="grid-catalog gap-4">
            {rooms.map((r) => (
              <li key={r.id}>
                <Link href={roomProductsHref(r.id)} className="group flex h-full flex-col gap-3 rounded-card bg-surface px-7 py-6 transition-colors duration-(--m2-fast) hover:bg-wine-soft max-sm:px-5">
                  <span className="flex items-center justify-between gap-4">
                    <span className="text-panel">{r.label}</span>
                    <span className="text-fg-secondary transition-colors duration-(--m2-fast) group-hover:text-wine">
                      <ArrowIcon />
                    </span>
                  </span>
                  <span className="text-fg-secondary">{roomPages[r.id].lead}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
