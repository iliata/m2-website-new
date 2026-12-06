import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RoomStudio } from "@/components/visualizer/RoomStudio";
import { studioRooms } from "@/lib/visualizer/studio-catalog";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = {
  title: "Визуализатор на стая | М2 Флорингс",
  description: "Пробвайте подове, облицовки, врати и санитария върху снимка на вашата стая.",
  alternates: { canonical: "/vizualizator" },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const itemId = (v: string | undefined) => (v && /^item-\d{1,12}$/u.test(v) ? v : undefined);

/**
 * Визуализаторът на цяла стая. Адресите от по-старите версии продължават да работят:
 * ?staya=<стая>, ?pod=<под> (и ?posoka=), ?material=<продукт>, ?proekt=<запазена стая>.
 */
export default async function StudioPage({ searchParams }: Props) {
  const [params, rooms] = await Promise.all([searchParams, studioRooms()]);
  const direction = one(params.posoka);
  return (
    <>
      <Header />
      <main id="main" className="wrap m2-inner-main vz-page">
        <h1 className="m2-content-title">Подредете своята стая</h1>
        <p className="vz-intro">Изберете под, стени, врата и санитария и ги вижте заедно в една стая. Накрая изпратете едно запитване за всичко.</p>
        <RoomStudio
          rooms={rooms}
          initial={{
            material: itemId(one(params.material)) ?? itemId(one(params.pod)),
            project: one(params.proekt)?.slice(0, 40),
            room: one(params.staya)?.slice(0, 20),
            direction: direction === "0" ? 0 : direction === "90" ? 90 : undefined,
          }}
        />
        <p className="vz-after">
          <Link href="/produkti" className="m2-text-link">Намерете продукт в каталога</Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
