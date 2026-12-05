import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";

export function InteriorPage({ title, eyebrow, children }: { title: string; eyebrow?: string; children: ReactNode }) {
  return (
    <>
      <div className="wrap"><Header /></div>
      <main id="main" className="wrap m2-inner-main">
        {eyebrow && <p className="m2-kicker">{eyebrow}</p>}
        <h1 className="m2-content-title">{title}</h1>
        {children}
      </main>
      <Footer />
    </>
  );
}
