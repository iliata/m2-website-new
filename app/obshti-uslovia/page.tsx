import type { Metadata } from "next";
import { DocPage } from "@/components/pages/DocPage";
import { pageMetadata } from "@/lib/content/seo";
import "@/styles/front.css";
import "@/styles/pages.css";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/obshti-uslovia");

export default function Page() {
  return <DocPage slug="obshti-uslovia" />;
}
