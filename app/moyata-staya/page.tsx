import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { MyRoomView } from "@/components/MyRoomView";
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

/** „Моята стая“ (Фаза 4, решение 8): всичко е в браузъра на посетителя. */
export default async function MyRoomPage({ searchParams }: { searchParams: Promise<{ staya?: string | string[]; snimka?: string }> }) {
  const { staya, snimka } = await searchParams;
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
