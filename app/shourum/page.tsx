import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { Faq, Lines, Proofs } from "@/components/pages/PageBits";
import { ShowroomHours } from "@/components/pages/ShowroomHours";
import { sections } from "@/config/sections";
import { frontMaterials } from "@/content/front";
import { showroomPage as t } from "@/content/pages";
import { catalog } from "@/lib/catalog";
import { faqFor, hoursView, mainPhone, pageContent, visitInfo } from "@/lib/content";
import { visitHasContent } from "@/lib/content/visit";
import { pageMetadata } from "@/lib/content/seo";
import "@/styles/front.css";
import "@/styles/pages.css";

export const generateMetadata = (): Promise<Metadata> => pageMetadata("/shourum");

const spaced = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const departments = ["floors", "walls", "doors", "bath", "outdoor"].map((id) => sections.find((s) => s.id === id)!);

export default async function ShowroomPage() {
  const [series, page, faq, { loc, rows, client }, visit] = await Promise.all([catalog.listSeries(), pageContent("shourum"), faqFor("shourum"), hoursView("showroom"), visitInfo("showroom")]);
  const phone = mainPhone(loc);
  const email = loc.emails.find((x) => x.trim())?.trim() ?? null;
  const counts = new Map<string, number>();
  for (const s of series) counts.set(s.sectionId, (counts.get(s.sectionId) ?? 0) + s.variants.length);
  const photo = frontMaterials.photos.bath;

  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap pg-hero sr-hero" aria-labelledby="sr-title">
          <div className="pg-hero-copy">
            <p className="fx-label pg-enter"><span className="hc-pulse" aria-hidden="true" />{page.label}</p>
            <Lines as="h1" id="sr-title" lines={page.title} className="fx-title pg-title" />
            <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{page.lead}</p>
            <div className="pg-actions pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
              <a href={loc.mapUrl} target="_blank" rel="noopener noreferrer" className="fx-btn fx-btn-wine"><PinIcon /> {t.directions}</a>
              <a href={phone.href} className="fx-btn hc-btn-line"><PhoneIcon /> {t.call}</a>
            </div>
            <Link prefetch={false} href="/zapitvane" className="fx-link pg-enter" style={{ "--i": 4 } as React.CSSProperties}>{t.inquiry} <ArrowIcon /></Link>
          </div>

          <div className="sr-visual">
            <figure className="sr-photo pg-enter" style={{ "--i": 1 } as React.CSSProperties}>
              {/* Място за истинска снимка от шоурума (CLAUDE_POLISH_NOTES.md, отворени въпроси). Дотогава: снимка на производител. */}
              <Image src={photo.src} alt={photo.alt} fill priority sizes="(max-width: 900px) 92vw, 48vw" quality={65} />
            </figure>
            <div className="sr-card pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
              <p className="sr-card-label">{t.card.address}</p>
              <a href={loc.mapUrl} target="_blank" rel="noopener noreferrer" className="sr-address">
                <span>{loc.address}<br />{loc.city}</span>
                <small>{t.card.map} <ArrowIcon /></small>
              </a>
              <p className="sr-card-label">{t.card.hours}</p>
              <ShowroomHours hours={rows} labels={t.status} todayLabel={t.card.today} exceptions={client} />
              <p className="sr-card-label">{t.card.phone}</p>
              <a href={phone.href} className="sr-phone">{phone.display}</a>
              {email && (
                <>
                  <p className="sr-card-label">{t.card.email}</p>
                  <a href={`mailto:${email}`} className="sr-mail">{email}</a>
                </>
              )}
            </div>
          </div>
        </section>

        {visitHasContent(visit) && (
          <section className="wrap sr-visit" aria-labelledby="sr-visit" data-visit>
            <div className="fx-head">
              <div>
                <p className="fx-label" data-rv>{t.visit.label}</p>
                <Lines id="sr-visit" lines={t.visit.title} />
              </div>
            </div>
            {visit.notes.length > 0 && (
              <dl className="sr-visit-notes">
                {visit.notes.map((n, i) => (
                  <div key={n.id} data-rv style={{ "--i": i } as React.CSSProperties}>
                    <dt>{t.visit.notes[n.id]}</dt>
                    <dd>{n.text}</dd>
                  </div>
                ))}
              </dl>
            )}
            {visit.photos.length > 0 && (
              <ul className="sr-visit-photos" aria-label={t.visit.photos}>
                {visit.photos.map((ph, i) => (
                  <li key={ph.src} data-rv style={{ "--i": i } as React.CSSProperties}>
                    <Image src={ph.src} alt={ph.alt} fill sizes="(max-width: 760px) 92vw, 30vw" quality={70} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <Proofs />

        <section className="fx-cats sr-see" aria-labelledby="sr-see">
          <div className="wrap fx-head">
            <div>
              <p className="fx-label" data-rv>{t.see.label}</p>
              <Lines id="sr-see" lines={t.see.title} />
            </div>
            <div className="fx-head-side" data-rv><p>{t.see.text}</p></div>
          </div>
          <div className="fx-cat-row">
            {departments.map((d, i) => {
              const p = frontMaterials.photos[d.id];
              return (
                <Link key={d.id} prefetch={false} href={d.href} className="fx-cat" data-rv="deal" style={{ "--i": i, "--d": i - 2 } as React.CSSProperties}>
                  <span className="fx-cat-photo">{p && <Image src={p.src} alt={p.alt} fill sizes="(max-width: 760px) 62vw, 19vw" quality={75} />}</span>
                  <span className="fx-cat-copy">
                    <span className="fx-cat-name">{d.label}</span>
                    <span className="fx-cat-note">{d.tagline}</span>
                    <span className="fx-cat-count">{spaced(counts.get(d.id) ?? 0)} {t.see.products}</span>
                    <span className="fx-cat-go" aria-hidden="true"><ArrowIcon /></span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="wrap sr-steps" aria-labelledby="sr-steps">
          <div className="fx-head">
            <div>
              <p className="fx-label" data-rv>{t.steps.label}</p>
              <Lines id="sr-steps" lines={t.steps.title} />
            </div>
          </div>
          <ol>
            {page.sections.map((s, i) => (
              <li key={s.title} data-rv style={{ "--i": i } as React.CSSProperties}>
                <span className="sr-step-no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
                {s.link && <Link prefetch={false} href={s.link.href} className="fx-link">{s.link.label} <ArrowIcon /></Link>}
              </li>
            ))}
          </ol>
        </section>

        <Faq items={faq} id="sr-faq" />

        <section className="sr-away" aria-labelledby="sr-away">
          <div className="wrap sr-away-inner">
            <div>
              <p className="fx-label" data-rv>{t.away.label}</p>
              <Lines id="sr-away" lines={t.away.title} />
              <p className="fx-text" data-rv>{t.away.text}</p>
            </div>
            <div className="sr-away-actions" data-rv>
              <a href={phone.href} className="sr-big-link"><PhoneIcon /><span>{phone.display}</span><ArrowIcon /></a>
              <Link prefetch={false} href="/zapitvane" className="sr-big-link"><span className="sr-big-dot" aria-hidden="true" /><span>{t.inquiry}</span><ArrowIcon /></Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
