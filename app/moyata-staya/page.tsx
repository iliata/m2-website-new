import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { MyRoomView } from "@/components/MyRoomView";
import { SharedProject } from "@/components/project/SharedProject";
import { myRoomText } from "@/content/my-room";
import { site } from "@/content/site";
import { inquiryLive } from "@/lib/inquiry";
import { resolveShared } from "@/lib/project/resolve";
import { SHARE_PARAM } from "@/lib/project/state";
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
 * вариантите и стаите, а имената, кодовете и снимките се четат от каталога.
 */
export default async function MyRoomPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const { staya, snimka } = params;
  const encoded = typeof params[SHARE_PARAM] === "string" ? (params[SHARE_PARAM] as string) : "";
  if (encoded) {
    const project = await resolveShared(encoded);
    return (
      <>
        <div className="wrap pb-hero-top pt-hero-top">
          <Header />
        </div>
        <main id="main" className="wrap pt-6 pb-section">
          <h1 className="text-page-title">{myRoomText.shared.title}</h1>
          <p className="mt-4 max-w-measure-xl text-lead text-fg-secondary">{myRoomText.shared.lead}</p>
          <SharedProject project={project} encoded={encoded} />
        </main>
        <Footer />
      </>
    );
  }
  return (
    <>
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main" className="wrap pt-6 pb-section">
        <h1 className="text-page-title">{myRoomText.title}</h1>
        <p className="mt-4 max-w-measure-xl text-lead text-fg-secondary">{myRoomText.lead}</p>
        <MyRoomView live={inquiryLive()} projectId={typeof staya === "string" ? staya : undefined} attachPreview={snimka === "1"} />
      </main>
      <Footer />
    </>
  );
}
