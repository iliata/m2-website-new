import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoorConfiguratorFromUrl } from "@/components/doors/DoorConfiguratorFromUrl";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { DOOR_CONFIGURATOR_PATH, doorUi } from "@/content/door-configurator";
import { site } from "@/content/site";
import { doorConfiguratorOpen, doorDatasetForClient } from "@/lib/doors/source";
import { inquiryLive } from "@/lib/inquiry";
import "@/styles/configurator.css";

export const metadata: Metadata = {
  title: `${doorUi.meta.title} — ${site.name}`,
  description: doorUi.meta.description,
  alternates: { canonical: DOOR_CONFIGURATOR_PATH },
  // страницата носи избора на посетителя в адреса; докато данните са демо, не се индексира изобщо
  robots: { index: false, follow: true },
};

/**
 * Конфигураторът на интериорни врати (DECISIONS.md № 96–104). Данните и дали се показват цени се решават при
 * сборката (lib/doors/source.ts): с изключени цени ценовата листа изобщо не стига до браузъра.
 * Страницата е готова, без сървър при заявка (№ 146). Изборът идва от адреса и се чете в браузъра, затова
 * споделената връзка отваря същата врата.
 */
export default async function DoorConfiguratorPage() {
  const { dataset, showPrices } = await doorDatasetForClient();
  if (!doorConfiguratorOpen(dataset)) notFound();
  return (
    <>
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main" className="wrap pt-6 pb-section">
        <p className="dc-eyebrow">{doorUi.eyebrow}</p>
        <h1 className="dc-title">{doorUi.title}</h1>
        <p className="mt-4 max-w-measure-xl text-lead text-fg-secondary">{doorUi.lead}</p>
        {dataset.demo && (
          <p className="dc-demo" data-door-demo>
            <span className="tag static mr-2 inline-block bg-wine">Демо</span>
            {doorUi.demoBanner}
          </p>
        )}
        <DoorConfiguratorFromUrl dataset={dataset} showPrices={showPrices} live={inquiryLive()} />
      </main>
      <Footer />
    </>
  );
}
