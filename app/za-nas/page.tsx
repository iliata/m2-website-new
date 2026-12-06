import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { Lines, Proofs, VisitBand } from "@/components/pages/PageBits";
import { aboutPage } from "@/content/pages";
import { aboutContent } from "@/lib/about";
import "@/styles/front.css";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: "За нас | М2 Флорингс",
  description: "М2 Флорингс е директен вносител на подове, врати, плочки и санитария от европейски производители, с шоурум в София.",
  alternates: { canonical: "/za-nas" },
};

export default function AboutPage() {
  const about = aboutContent();
  if (!about) notFound();
  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap pg-hero ab-hero" aria-labelledby="ab-title">
          <div className="pg-hero-copy">
            <p className="fx-label pg-enter">{aboutPage.label}</p>
            <Lines as="h1" id="ab-title" lines={aboutPage.title} className="fx-title pg-title" />
            <div className="pg-prose pg-enter" style={{ "--i": 2 } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: about.intro }} />
          </div>
          <figure className="ab-photo pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
            <Image src={aboutPage.photo.src} alt={aboutPage.photo.alt} fill priority sizes="(max-width: 900px) 92vw, 44vw" quality={65} />
          </figure>
        </section>

        <Proofs />

        <section className="wrap ab-brands" aria-labelledby="ab-brands">
          <div className="fx-head">
            <div>
              <p className="fx-label" data-rv>{aboutPage.partnersLabel}</p>
              <Lines id="ab-brands" lines={aboutPage.partnersTitle} />
            </div>
            {about.partnersNote && <div className="fx-head-side" data-rv><p>{about.partnersNote}</p></div>}
          </div>
          {about.groups.map((g, gi) => (
            <div key={g.title} className="ab-group" data-main={gi === 0 || undefined}>
              <h3 className="ab-group-title" data-rv>{g.title}</h3>
              <ul className="ab-grid">
                {g.brands.map((b, i) => (
                  <li key={b.name} className="ab-brand" data-rv style={{ "--i": i % 4 } as React.CSSProperties}>
                    <div className="ab-logo">
                      {b.logo
                        // eslint-disable-next-line @next/next/no-img-element -- логата са от стария сайт, малки и с различни размери
                        ? <img src={b.logo} alt={b.name} loading="lazy" decoding="async" />
                        : <span>{b.name}</span>}
                    </div>
                    {b.meta && <p className="ab-meta">{b.meta}</p>}
                    <p className="ab-text">{b.text}</p>
                    <p className="ab-links">
                      {b.products && <Link prefetch={false} href={b.products} className="fx-link">{aboutPage.products} <ArrowIcon /></Link>}
                      {b.site && <a href={b.site.href} target="_blank" rel="noopener noreferrer" className="ab-site">{b.site.label} ↗</a>}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <VisitBand variant="about" />
      </main>
      <Footer />
    </>
  );
}
