import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { AwayBand, Faq, Lines } from "@/components/pages/PageBits";
import { proPage as t } from "@/content/pages";
import { site } from "@/content/site";
import { faqFor, pageContent } from "@/lib/content";
import { pageMetadata } from "@/lib/content/seo";
import { partText } from "@/lib/editorial-parts";
import "@/styles/front.css";
import "@/styles/pages.css";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/stranitsi/raboti-s-nas");

const tones = ["sand", "blush", "sage"] as const;
const cap = (s: string) => s.charAt(0).toLocaleUpperCase("bg") + s.slice(1);

export default async function ProPage() {
  // текстовете са от панела („Страници и въпроси“), без публикувано: старата страница, разделена както досега
  const [doc, faq] = await Promise.all([pageContent("raboti-s-nas"), faqFor("raboti-s-nas")]);
  const page = { intro: doc.intro, parts: doc.sections.map((s) => ({ id: s.id, title: s.title, html: s.body })), faq };
  // Абзацът само с връзки към частите („Архитекти и дизайнери · …“) се заменя с бутончетата отдолу.
  const intro = partText(page.intro).paragraphs.filter((p) => !/^(\s*<a [^>]*>[^<]*<\/a>\s*·?\s*)+$/.test(p));
  const contactMail = site.inquiryEmail.pro;

  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap pg-hero pr-hero" aria-labelledby="pr-title">
          <div className="pg-hero-copy">
            <p className="fx-label pg-enter">{doc.label}</p>
            <Lines as="h1" id="pr-title" lines={doc.title} className="fx-title pg-title" />
            {intro.map((p, i) => <p key={p} className="fx-text pg-enter" style={{ "--i": 2 + i } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: p }} />)}
            <nav className="pr-jump pg-enter" style={{ "--i": 3 } as React.CSSProperties} aria-label={t.jump}>
              {page.parts.map((p) => <a key={p.id} href={`#${p.id}`}>{cap(p.title.replace(/^За /, ""))}</a>)}
            </nav>
            <div className="pg-actions pg-enter" style={{ "--i": 4 } as React.CSSProperties}>
              <a href="#pr-away" className="fx-btn fx-btn-wine">{t.contact} <ArrowIcon /></a>
              <Link prefetch={false} href={t.catalog.href} className="fx-btn hc-btn-line">{t.catalog.label}</Link>
            </div>
          </div>
          <figure className="ab-photo pg-enter" style={{ "--i": 1 } as React.CSSProperties}>
            <Image src={t.photo.src} alt={t.photo.alt} fill priority sizes="(max-width: 900px) 92vw, 46vw" quality={65} />
          </figure>
        </section>

        <section className="wrap pr-list" aria-label={t.label}>
          {page.parts.map((part, i) => {
            const { paragraphs, items } = partText(part.html);
            const contact = paragraphs.find((p) => /^Отдел/.test(p.replace(/<[^>]+>/g, "")));
            const text = paragraphs.filter((p) => p !== contact);
            return (
              <article key={part.id} id={part.id} className="pr-aud" data-tone={tones[i % 3]} data-rv="rise">
                <div className="pr-aud-head">
                  <span className="sr-step-no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  <h2>{part.title}</h2>
                  {text.map((p) => <p key={p} dangerouslySetInnerHTML={{ __html: p }} />)}
                </div>
                {items.length > 0 && (
                  <ul className="pr-points">
                    {items.map((it, k) => <li key={it} data-rv style={{ "--i": k } as React.CSSProperties} dangerouslySetInnerHTML={{ __html: it }} />)}
                  </ul>
                )}
                {contact && <p className="pr-contact" dangerouslySetInnerHTML={{ __html: contact }} />}
              </article>
            );
          })}
        </section>

        <Faq items={page.faq} id="pr-faq" />

        <AwayBand
          id="pr-away"
          label={t.away.label}
          title={t.away.title}
          text={t.away.text}
          links={[
            { href: `mailto:${contactMail}`, label: contactMail, icon: "mail" },
            { href: "/zapitvane", label: t.inquiry, icon: "dot" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
