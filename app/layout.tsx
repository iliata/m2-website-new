import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import Script from "next/script";
import { MobileBar } from "@/components/MobileBar";
import { Reveal } from "@/components/Reveal";
import { JsonLd } from "@/components/seo/JsonLd";
import { site } from "@/content/site";
import { localBusinessLd } from "@/lib/seo";
import "@/styles/globals.css";

const onest = Onest({
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-onest",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: "М2 Флорингс — подове, стени, врати и баня",
  description: "Подове, стени, врати и баня от директен вносител. Шоурум в София, бул. Симеоновско шосе 120.",
  // Сайтът още не е пуснат: не се индексира (SEO е във Фаза 3 и 6).
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  // Цветът на лентата на браузъра на телефон = --m2-bg (metadata не може да чете CSS променливи).
  themeColor: "#f7f4f2",
};

/**
 * Включва плавното появяване на секциите само ако има JS и няма намалено движение,
 * преди първото изрисуване, за да няма премигване. Без JS нищо не се скрива.
 */
const revealScript = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('reveal-on')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bg" className={onest.variable} suppressHydrationWarning>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-pill focus:bg-surface focus:px-5 focus:py-3 focus:text-fg">
          Към съдържанието
        </a>
        {children}
        <MobileBar />
        <JsonLd data={localBusinessLd()} />
        <Reveal />
        <Script id="m2-reveal" strategy="beforeInteractive">
          {revealScript}
        </Script>
      </body>
    </html>
  );
}
