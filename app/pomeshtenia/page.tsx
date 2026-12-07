import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RevealRoot } from "@/components/home/FrontMotion";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { RoomPicker } from "@/components/rooms/RoomPicker";
import { JsonLd } from "@/components/seo/JsonLd";
import { catalogText } from "@/content/catalog";
import { roomPageText, roomsIndex as t } from "@/content/room-pages";
import { defaultRoom } from "@/content/rooms";
import { pickerRooms } from "@/lib/rooms/picker";
import { breadcrumbLd } from "@/lib/seo";
import "@/styles/front.css";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: `${roomPageText.listTitle}: подове, стени и врати за всяка стая — ${roomPageText.metaSuffix}`,
  description: roomPageText.listLead,
  alternates: { canonical: "/pomeshtenia" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * „Помещения“ (полиране, шести кръг, ROOMS_PLAN.md): четирите стъпки и изборът на стая. Избраната стая показва
 * веднага какво ѝ подхожда, с истински продукти от каталога, и води към страницата си, визуализатора и запитването.
 * ?staya=<стая> отваря страницата с тази стая избрана (старите връзки „Вижте стаята в 3D“ продължават да работят).
 */
export default async function RoomsPage({ searchParams }: Props) {
  const raw = (await searchParams).staya;
  const asked = Array.isArray(raw) ? raw[0] : raw;
  const rooms = await pickerRooms(4);
  const initial = rooms.find((r) => r.id === asked)?.id ?? rooms.find((r) => r.id === defaultRoom)?.id ?? rooms[0]?.id ?? defaultRoom;
  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: roomPageText.listTitle, href: "/pomeshtenia" },
        ])}
      />
      <Header />
      <main id="main" className="fx pg rm">
        <RevealRoot />
        <section className="wrap rm-hero" aria-labelledby="rm-title">
          <div className="rm-hero-copy">
            <p className="fx-label pg-enter">{t.label}</p>
            <Lines as="h1" id="rm-title" lines={t.title} className="fx-title pg-title" />
          </div>
          <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{t.lead}</p>
          <ol className="rm-steps" aria-label={t.stepsLabel}>
            {t.steps.map((s, i) => (
              <li key={s.title} className="pg-enter" style={{ "--i": i + 3 } as React.CSSProperties}>
                <span className="rm-step-no" aria-hidden="true">{i + 1}</span>
                <strong>{s.title}</strong>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="wrap rm-pick" aria-label={t.pickLabel}>
          <RoomPicker rooms={rooms} initial={initial} />
        </section>

        <VisitBand variant="rooms" />
      </main>
      <Footer />
    </>
  );
}
