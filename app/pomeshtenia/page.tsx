import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { HouseBlock } from "@/components/house3d/HouseBlock";
import { ArrowIcon } from "@/components/icons";
import { JsonLd } from "@/components/seo/JsonLd";
import { catalogText } from "@/content/catalog";
import { frontRooms } from "@/content/front";
import { roomPages, roomPageText } from "@/content/room-pages";
import { type RoomId, roomProductsHref, rooms } from "@/content/rooms";
import { breadcrumbLd } from "@/lib/seo";
import "@/styles/pages.css";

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
          <ul className="rm-grid">
            {rooms.map((r) => {
              const photo = frontRooms.photos[r.id];
              return (
                <li key={r.id}>
                  <Link prefetch={false} href={roomProductsHref(r.id)} className="rm-card">
                    <span className="rm-photo">{photo && <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 25vw" quality={65} />}</span>
                    <span className="rm-copy">
                      <span className="rm-name">{r.label}</span>
                      <span className="rm-lead">{roomPages[r.id].lead}</span>
                    </span>
                    <span className="rm-go" aria-hidden="true"><ArrowIcon /></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
