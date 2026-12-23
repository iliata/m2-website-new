import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RoomStudioFromUrl } from "@/components/visualizer/RoomStudioFromUrl";
import { studioRooms } from "@/lib/visualizer/studio-catalog";
import { pageMetadata } from "@/lib/content/seo";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/vizualizator");

/**
 * Визуализаторът на цяла стая. Адресите от по-старите версии продължават да работят:
 * ?staya=<стая>, ?pod=<под> (и ?posoka=), ?material=<продукт>, ?proekt=<запазена стая>. Параметрите се четат в
 * браузъра (components/visualizer/RoomStudioFromUrl.tsx): страницата е готова, без сървър при заявка (№ 146).
 */
export default async function StudioPage() {
  const rooms = await studioRooms();
  return (
    <>
      <Header />
      <main id="main" className="wrap m2-inner-main vz-page">
        <h1 className="m2-content-title">Подредете своята стая</h1>
        <p className="vz-intro">Изберете под, стени, врата и санитария и ги вижте заедно в една стая. Накрая изпратете едно запитване за всичко.</p>
        <RoomStudioFromUrl rooms={rooms} />
        <p className="vz-after">
          <Link prefetch={false} href="/produkti" className="m2-text-link">Намерете продукт в каталога</Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
