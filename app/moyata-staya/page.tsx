import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ProjectFromUrl, ProjectHeading } from "@/components/project/ProjectFromUrl";
import { myRoomText } from "@/content/my-room";
import { site } from "@/content/site";
import { inquiryLive } from "@/lib/inquiry";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: `${myRoomText.title} — ${site.name}`,
  description: myRoomText.lead,
  alternates: { canonical: "/moyata-staya" },
  // личната страница на посетителя: не се индексира
  robots: { index: false, follow: true },
};

/**
 * „Моят проект“ (Фаза 4, решение 8; етап Б1 на плана за доверието): всичко е в браузъра на посетителя.
 * С `?spisak=…` страницата показва проект от връзка за споделяне, само за четене: в адреса има само id на
 * вариантите и стаите, а имената, кодовете и снимките идват от каталога. Страницата е готова (DECISIONS.md № 146):
 * адресът се чете в браузъра (components/project/ProjectFromUrl.tsx).
 */
export default function MyRoomPage() {
  return (
    <>
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main" className="wrap pt-6 pb-section">
        <Suspense fallback={<ProjectHeading />}>
          <ProjectFromUrl live={inquiryLive()} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
