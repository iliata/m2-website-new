import { withMarkers } from "@/content/needinfo";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, PhoneIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { Faq, Lines, Proofs, VisitBand } from "@/components/pages/PageBits";
import { servicesPage as t } from "@/content/pages";
import { site } from "@/content/site";
import { faqFor, pageContent } from "@/lib/content";
import { adjustServices } from "@/lib/content/defaults";
import { pageMetadata } from "@/lib/content/seo";
import { partText, type Part } from "@/lib/editorial-parts";
import "@/styles/front.css";
import "@/styles/pages.css";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/uslugi");

const no = (n: number) => String(n).padStart(2, "0");

export default async function ServicesPage() {
  // текстовете са от панела („Страници и въпроси“), без публикувано: старата страница, разделена както досега
  const [page, faq] = await Promise.all([pageContent("uslugi"), faqFor("uslugi")]);
  const parts: Part[] = adjustServices(page.sections.map((s) => ({ id: s.id, title: s.title, html: withMarkers(s.body), level: 2 })), (id, title, html) => ({ id, title, html, level: 2 }));
  const stepsPart = parts.find((p) => /как работим/i.test(p.title));
  const services = parts.filter((p) => p !== stepsPart);
  const used = new Set<Part>();
  const groups = t.groups.map((g) => {
    const items = services.filter((s) => !used.has(s) && g.match.some((m) => s.title.toLowerCase().startsWith(m)));
    items.forEach((s) => used.add(s));
    return { ...g, items };
  });
  groups[groups.length - 1].items.push(...services.filter((s) => !used.has(s)));
  // Поредният номер на услугата през всички групи
  const starts = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.items.length, 0));
  const steps = stepsPart ? partText(stepsPart.html).items : [];

  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap pg-hero us-hero" aria-labelledby="us-title">
          <div className="pg-hero-copy">
            <p className="fx-label pg-enter">{page.label}</p>
            <Lines as="h1" id="us-title" lines={page.title} className="fx-title pg-title" />
            {page.intro && <div className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: page.intro }} />}
            <div className="pg-actions pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
              <Link prefetch={false} href="/shourum" className="fx-btn fx-btn-wine">{t.visit} <ArrowIcon /></Link>
              <a href={site.phone.href} className="fx-btn hc-btn-line"><PhoneIcon /> {t.call}</a>
            </div>
            <Link prefetch={false} href="/zapitvane" className="fx-link pg-enter" style={{ "--i": 4 } as React.CSSProperties}>{t.inquiry} <ArrowIcon /></Link>
          </div>
          <figure className="ab-photo pg-enter" style={{ "--i": 1 } as React.CSSProperties}>
            <Image src={t.photo.src} alt={t.photo.alt} fill priority sizes="(max-width: 900px) 92vw, 46vw" quality={65} />
          </figure>
        </section>

        <Proofs />

        <section className="us-services" aria-label="Услугите">
          {groups.filter((g) => g.items.length).map((g, gi, all) => {
            const last = gi === all.length - 1;
            return (
              <div key={g.id} className={`wrap us-group${last ? " us-group-tiles" : ""}`} data-tone={g.tone}>
                <div className="us-group-head">
                  <p className="fx-label" data-rv>{no(gi + 1)} · {g.label}</p>
                  <h2 className="us-group-title" data-rv>{g.title}</h2>
                </div>
                <ul className="us-list">
                  {g.items.map((s, i) => {
                    const { paragraphs, items, links } = partText(s.html);
                    return (
                      <li key={s.id} className="us-item" data-rv style={{ "--i": i } as React.CSSProperties}>
                        {!last && <span className="us-no" aria-hidden="true">{no(starts[groups.indexOf(g)] + i + 1)}</span>}
                        <h3>{s.title}</h3>
                        <div className="us-body">
                          {paragraphs.map((p) => {
                            // Абзац с много връзки (монтажът по продукти): текстът преди тях и връзките като бутончета.
                            if (links.length < 4 || !/<a /.test(p)) return <p key={p} dangerouslySetInnerHTML={{ __html: p }} />;
                            return (
                              <div key={p}>
                                <p>{p.split("<a")[0].replace(/[\s–-]+$/, "")}:</p>
                                <p className="us-chips">{links.map((l) => <Link key={l.href} prefetch={false} href={l.href}>{l.label}</Link>)}</p>
                              </div>
                            );
                          })}
                          {items.length > 0 && <ul className="us-points">{items.map((it) => <li key={it} dangerouslySetInnerHTML={{ __html: it }} />)}</ul>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>

        {steps.length > 0 && (
          <section className="wrap us-steps" aria-labelledby="us-steps">
            <div className="fx-head">
              <div>
                <p className="fx-label" data-rv>{t.steps.label}</p>
                <Lines id="us-steps" lines={t.steps.title} />
              </div>
            </div>
            <ol data-rv="line">
              {steps.map((s, i) => (
                <li key={s} data-rv style={{ "--i": i } as React.CSSProperties}>
                  <span className="us-step-dot" aria-hidden="true">{i + 1}</span>
                  <span dangerouslySetInnerHTML={{ __html: s }} />
                </li>
              ))}
            </ol>
            <p className="us-pro" data-rv>
              {t.pro.text} <Link prefetch={false} href={t.pro.href} className="fx-link">{t.pro.link} <ArrowIcon /></Link>
            </p>
          </section>
        )}

        <Faq items={faq} id="us-faq" />
        <VisitBand variant="services" />
      </main>
      <Footer />
    </>
  );
}
