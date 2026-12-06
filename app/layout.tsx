import type { Metadata, Viewport } from "next";
import { Geologica, Jost, Manrope, Onest } from "next/font/google";
import { MobileBar } from "@/components/MobileBar";
import { JsonLd } from "@/components/seo/JsonLd";
import { site } from "@/content/site";
import { localBusinessLd } from "@/lib/seo";
import "@/styles/globals.css";
import "@/styles/retail.css";
import "@/styles/polish.css";

const font = Onest({ subsets: ["cyrillic", "latin"], variable: "--font-onest", display: "swap" });
// Шрифт за заглавията. ВРЕМЕННО се зареждат три, докато собственикът избере (html[data-display]); после остава един.
const display = Geologica({ subsets: ["cyrillic", "latin"], variable: "--font-display", display: "swap", weight: ["400", "500", "600"] });
const jost = Jost({ subsets: ["cyrillic", "latin"], variable: "--font-jost", display: "swap", preload: false });
const manrope = Manrope({ subsets: ["cyrillic", "latin"], variable: "--font-manrope", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: "М2 Флорингс | Подове, врати, стени и баня",
  description: site.tagline,
  ...(process.env.NEXT_PUBLIC_INDEXABLE === "true" ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = { themeColor: "#f8f4ee" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bg" className={`${font.variable} ${display.variable} ${jost.variable} ${manrope.variable}`}>
      <body>
        <a href="#main" className="m2-skip">Към съдържанието</a>
        {children}
        <MobileBar />
        <JsonLd data={localBusinessLd()} />
      </body>
    </html>
  );
}
