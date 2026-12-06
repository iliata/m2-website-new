import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, SearchIcon } from "@/components/icons";
import { Lines } from "@/components/pages/PageBits";
import { sections } from "@/config/sections";
import { frontMaterials } from "@/content/front";
import { notFoundPage as t } from "@/content/pages";
import "@/styles/front.css";
import "@/styles/pages.css";

const departments = ["floors", "walls", "doors", "bath", "outdoor"].map((id) => sections.find((s) => s.id === id)!);

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <section className="wrap nf" aria-labelledby="nf-title">
          <p className="fx-label pg-enter">{t.label}</p>
          <Lines as="h1" id="nf-title" lines={t.title} className="fx-title pg-title" />
          <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{t.text}</p>
          <div className="pg-actions pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
            <Link prefetch={false} href={t.search.href} className="fx-btn fx-btn-wine"><SearchIcon /> {t.search.label}</Link>
            <Link prefetch={false} href={t.catalog.href} className="fx-btn hc-btn-line">{t.catalog.label}</Link>
            <Link prefetch={false} href={t.home.href} className="fx-link">{t.home.label} <ArrowIcon /></Link>
          </div>
          <ul className="nf-sections">
            {departments.map((d, i) => {
              const p = frontMaterials.photos[d.id];
              return (
                <li key={d.id} className="pg-enter" style={{ "--i": 4 + i } as React.CSSProperties}>
                  <Link prefetch={false} href={d.href}>
                    <span className="nf-photo">{p && <Image src={p.src} alt="" fill sizes="(max-width: 700px) 30vw, 14vw" quality={60} />}</span>
                    <span>{d.label}</span>
                    <ArrowIcon />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
