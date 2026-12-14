import type { Metadata, Viewport } from "next";
import { Geologica, Onest } from "next/font/google";
import { MobileBar } from "@/components/MobileBar";
import { NavRetryReset } from "@/components/NavRecover";
import { JsonLd } from "@/components/seo/JsonLd";
import { site } from "@/content/site";
import { location, mainPhone } from "@/lib/content";
import { localBusinessLd } from "@/lib/seo";
import "@/styles/globals.css";
import "@/styles/retail.css";
import "@/styles/polish.css";

const font = Onest({ subsets: ["cyrillic", "latin"], variable: "--font-onest", display: "swap" });
// Шрифт за заглавията: Geologica с български форми на буквите (избор на собственика, DECISIONS 2026-12-06, ред 20).
const display = Geologica({ subsets: ["cyrillic", "latin"], variable: "--font-display", display: "swap", weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: "М2 Флорингс | Подове, врати, стени и баня",
  description: site.tagline,
  ...(process.env.NEXT_PUBLIC_INDEXABLE === "true" ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = { themeColor: "#f8f4ee" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const showroom = await location("showroom");
  return (
    <html lang="bg" className={`${font.variable} ${display.variable}`}>
      <body>
        <a href="#main" className="m2-skip">Към съдържанието</a>
        {children}
        <MobileBar phoneHref={mainPhone(showroom).href} />
        <NavRetryReset />
        <JsonLd data={localBusinessLd(showroom)} />
      </body>
    </html>
  );
}
