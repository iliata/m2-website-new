import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectPrintLoading, ProjectPrintView } from "@/components/project/ProjectFromUrl";
import { myRoomText } from "@/content/my-room";
import { site } from "@/content/site";
import { addressLine, hoursView, mainPhone } from "@/lib/content";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: `${myRoomText.print.title} — ${site.name}`,
  // личен списък: не се индексира
  robots: { index: false, follow: false },
};

/**
 * Изглед за шоурума и печат (етап Б1 на плана за доверието). Страницата е готова (DECISIONS.md № 146): продуктите от
 * адреса се четат в браузъра (components/project/ProjectFromUrl.tsx); контактите и работното време са от „Обекти и
 * работно време“ в панела.
 */
export default async function ProjectPrintPage() {
  const { loc, rows } = await hoursView("showroom");
  const showroom = { name: loc.name, address: addressLine(loc) ?? "", phone: mainPhone(loc).display, email: loc.emails[0], hours: rows.map(({ days, time }) => ({ days, time })) };
  return (
    <Suspense fallback={<ProjectPrintLoading />}>
      <ProjectPrintView showroom={showroom} />
    </Suspense>
  );
}
