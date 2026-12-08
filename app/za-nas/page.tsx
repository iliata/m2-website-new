import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { Faq, Lines, Proofs, VisitBand } from "@/components/pages/PageBits";
import { aboutPage } from "@/content/pages";
import { aboutContent } from "@/lib/about";
import { faqFor, pageContent } from "@/lib/content";
import { pageMetadata } from "@/lib/content/seo";
import "@/styles/front.css";
import "@/styles/pages.css";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/za-nas");

export default async function AboutPage() {
  const about = aboutContent();
  if (!about) notFound();
  // надписът, заглавието и уводът са от панела („Страници и въпроси“); марките идват от старата страница
  const [page, faq] = await Promise.all([pageContent("za-nas"), faqFor("za-nas")]);
  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap pg-hero ab-hero" aria-labelledby="ab-title">
          <div className="pg-hero-copy">
            <p className="fx-label pg-enter">{page.label}</p>
            <Lines as="h1" id="ab-title" lines={page.title} className="fx-title pg-title" />
            <div className="pg-prose pg-enter" style={{ "--i": 2 } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: page.intro }} />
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

        <Faq items={faq} id="ab-faq" />
        <VisitBand variant="about" />
      </main>
      <Footer />
    </>
  );
}
