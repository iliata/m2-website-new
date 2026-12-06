import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { MobileBar } from "@/components/MobileBar";
import { JsonLd } from "@/components/seo/JsonLd";
import { site } from "@/content/site";
import { localBusinessLd } from "@/lib/seo";
import "@/styles/globals.css";
import "@/styles/retail.css";

const font = Onest({ subsets: ["cyrillic", "latin"], variable: "--font-onest", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: "М2 Флорингс | Подове, врати, стени и баня",
  description: site.tagline,
  ...(process.env.NEXT_PUBLIC_INDEXABLE === "true" ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = { themeColor: "#f6f0e7" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bg" className={font.variable}>
      <body>
        <a href="#main" className="m2-skip">Към съдържанието</a>
        {children}
        <MobileBar />
        <JsonLd data={localBusinessLd()} />
      </body>
    </html>
  );
}
