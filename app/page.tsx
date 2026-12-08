import type { Metadata } from "next";
import { Front } from "@/components/home/Front";
import { pageMetadata } from "@/lib/content/seo";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/", { openGraph: { images: ["/img/og-home.jpg"] } });

export default function HomePage() {
  return <Front />;
}
