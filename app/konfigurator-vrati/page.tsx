import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoorConfigurator } from "@/components/doors/DoorConfigurator";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { DOOR_CONFIGURATOR_PATH, doorUi } from "@/content/door-configurator";
import { site } from "@/content/site";
import { shareFromParams } from "@/lib/doors/share";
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
 * Конфигураторът на интериорни врати (DECISIONS.md № 96–104). Данните и дали се показват цени се решават на
 * сървъра при всяка заявка (lib/doors/source.ts): с изключени цени ценовата листа изобщо не стига до браузъра.
 * Изборът идва от адреса, затова споделената връзка отваря същата врата.
 */
export default async function DoorConfiguratorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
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
        <DoorConfigurator dataset={dataset} showPrices={showPrices} initialShare={shareFromParams(params)} initialCollection={typeof params.kol === "string" ? params.kol : undefined} live={inquiryLive()} />
      </main>
      <Footer />
    </>
  );
}
