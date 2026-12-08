import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PhoneIcon } from "@/components/icons";
import { InquiryFields } from "@/components/InquiryFields";
import { RevealRoot } from "@/components/home/FrontMotion";
import { Lines } from "@/components/pages/PageBits";
import { ShowroomHours } from "@/components/pages/ShowroomHours";
import { inquiryPage as t, showroomPage } from "@/content/pages";
import { site } from "@/content/site";
import { hoursView } from "@/lib/content";
import { inquiryLive } from "@/lib/inquiry";
import "@/styles/front.css";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: "Запитване | М2 Флорингс",
  robots: { index: false, follow: true },
};

export default async function InquiryPage() {
  const { rows, client } = await hoursView("showroom");
  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap iq" aria-labelledby="iq-title">
          <div className="iq-main">
            <p className="fx-label pg-enter">{t.label}</p>
            <Lines as="h1" id="iq-title" lines={t.title} className="fx-title pg-title" />
            <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{t.lead}</p>
            <div className="iq-form pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
              <InquiryFields source="general" products={[]} live={inquiryLive()} />
            </div>
          </div>
          <aside className="iq-side pg-enter" style={{ "--i": 2 } as React.CSSProperties} aria-label={t.next.title}>
            <div className="iq-card iq-next">
              <p className="sr-card-label">{t.next.title}</p>
              <ol>{t.next.steps.map((s, i) => <li key={s}><span aria-hidden="true">{i + 1}</span>{s}</li>)}</ol>
            </div>
            <div className="iq-card">
              <p className="sr-card-label">{t.call}</p>
              <a href={site.phone.href} className="sr-phone iq-phone"><PhoneIcon /> {site.phone.display}</a>
              <p className="sr-card-label">{t.hours}</p>
              <ShowroomHours hours={rows} labels={showroomPage.status} todayLabel={showroomPage.card.today} exceptions={client} />
            </div>
          </aside>
        </section>
      </main>
      <Footer />
    </>
  );
}
