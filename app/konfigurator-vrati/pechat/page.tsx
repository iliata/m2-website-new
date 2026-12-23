import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DoorPrintView } from "@/components/doors/DoorPrintView";
import { doorUi } from "@/content/door-configurator";
import { site } from "@/content/site";
import { addressLine, hoursView, mainPhone } from "@/lib/content";
import { doorConfiguratorOpen, doorDatasetForClient } from "@/lib/doors/source";
import "@/styles/pages.css";
import "@/styles/configurator.css";

export const metadata: Metadata = {
  title: `${doorUi.printTitle} — ${site.name}`,
  // личен избор: не се индексира
  robots: { index: false, follow: false },
};

/**
 * Изглед за шоурума и печат: същата конфигурация от адреса. Страницата е готова (DECISIONS.md № 146); изборът се
 * чете в браузъра (components/doors/DoorPrintView.tsx).
 */
export default async function DoorPrintPage() {
  const { dataset, showPrices } = await doorDatasetForClient();
  if (!doorConfiguratorOpen(dataset)) notFound();
  const { loc } = await hoursView("showroom");
  return (
    <Suspense fallback={null}>
      <DoorPrintView dataset={dataset} showPrices={showPrices} showroom={{ name: loc.name, address: addressLine(loc) ?? "", phone: mainPhone(loc).display }} />
    </Suspense>
  );
}
