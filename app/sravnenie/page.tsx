import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { CompareLoading, CompareView } from "@/components/discovery/CompareView";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { comparePage as t } from "@/content/discovery";
import { compareEmpty } from "@/content/pages";
import "@/styles/front.css";
import "@/styles/pages.css";
import "@/styles/discovery.css";

export const metadata: Metadata = {
  title: "Сравнение на продукти | М2 Флорингс",
  robots: { index: false, follow: true },
};

/**
 * Сравнението е готова страница (DECISIONS.md № 146): продуктите от адреса се четат в браузъра от статичния
 * справочник по вариант (components/discovery/CompareView.tsx). Тук са само рамката и текстовете.
 */
export default function ComparePage() {
  return (
    <>
      <Header />
      <Suspense fallback={<CompareLoading />}>
        <CompareView
          title={<Lines as="h1" id="dv-title" lines={t.title} className="fx-title pg-title" />}
          emptyTitle={<Lines as="h1" id="cmp-title" lines={compareEmpty.title} className="fx-title pg-title" />}
          visit={<VisitBand variant="compare" />}
        />
      </Suspense>
      <Footer />
    </>
  );
}
