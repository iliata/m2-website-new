import type { Metadata } from "next";
import { InquiryFields } from "@/components/InquiryFields";
import { InteriorPage } from "@/components/retail/InteriorPage";
import { inquiryLive } from "@/lib/inquiry";

export const metadata: Metadata = {
  title: "Запитване | М2 Флорингс",
  robots: { index: false, follow: true },
};

export default function InquiryPage() {
  return <InteriorPage title="Изпратете запитване"><div className="m2-prose"><InquiryFields products={[]} live={inquiryLive()} /></div></InteriorPage>;
}
