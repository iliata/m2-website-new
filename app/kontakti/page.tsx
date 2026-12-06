import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { AwayBand, Lines } from "@/components/pages/PageBits";
import { ShowroomHours } from "@/components/pages/ShowroomHours";
import { contactsPage as t, showroomPage } from "@/content/pages";
import { site } from "@/content/site";
import { contactPlaces } from "@/lib/editorial-parts";
import "@/styles/front.css";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: "Контакти | М2 Флорингс",
  description: "Шоурум и склад на бул. Симеоновско шосе 120, София. Телефони, имейли и работно време на шоурума и отделите на М2 Флорингс.",
  alternates: { canonical: "/kontakti" },
};

export default function ContactsPage() {
  const places = contactPlaces();
  const showroom = places[0];
  const email = showroom?.emails[0] ?? site.inquiryEmail.default;

  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap pg-hero ct-hero" aria-labelledby="ct-title">
          <div className="pg-hero-copy">
            <p className="fx-label pg-enter"><span className="hc-pulse" aria-hidden="true" />{t.label}</p>
            <Lines as="h1" id="ct-title" lines={t.title} className="fx-title pg-title" />
            <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{t.lead}</p>
          </div>

          <div className="ct-board pg-enter" style={{ "--i": 2 } as React.CSSProperties}>
            <a href={site.phone.href} className="ct-row ct-row-big">
              <span className="ct-row-label">{t.card.phone}</span>
              <span className="ct-row-value"><PhoneIcon /> {site.phone.display}</span>
              <ArrowIcon />
            </a>
            <a href={`mailto:${email}`} className="ct-row">
              <span className="ct-row-label">{t.card.email}</span>
              <span className="ct-row-value">{email}</span>
              <ArrowIcon />
            </a>
            <a href={site.showroom.mapUrl} target="_blank" rel="noopener noreferrer" className="ct-row">
              <span className="ct-row-label">{t.card.address}</span>
              <span className="ct-row-value"><PinIcon /> {site.showroom.city}, {site.showroom.address}<small>{t.landmark}</small></span>
              <ArrowIcon />
            </a>
            <div className="ct-hours">
              <span className="ct-row-label">{t.card.hours}</span>
              <ShowroomHours hours={site.showroom.hours} labels={showroomPage.status} todayLabel={t.card.today} />
            </div>
          </div>
        </section>

        {places.length > 0 && (
          <section className="wrap ct-places" aria-labelledby="ct-places">
            <div className="fx-head">
              <div>
                <p className="fx-label" data-rv>{t.places.label}</p>
                <Lines id="ct-places" lines={t.places.title} />
              </div>
            </div>
            <ul className="ct-grid">
              {places.map((p, i) => (
                <li key={p.name} className="ct-place" data-rv style={{ "--i": i % 3 } as React.CSSProperties}>
                  <p className="ct-group">{p.group}</p>
                  <h3>{p.name}</h3>
                  {p.address && <p className="ct-address">{p.address}</p>}
                  {p.phones.length > 0 && (
                    <ul className="ct-phones" aria-label={t.fields.phone}>
                      {p.phones.map((ph) => (
                        <li key={ph.href + ph.person}>
                          <a href={ph.href}>{ph.display}</a>
                          {ph.person && <span>{ph.person}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {p.emails.length > 0 && (
                    <p className="ct-emails">{p.emails.map((e) => <a key={e} href={`mailto:${e}`}>{e}</a>)}</p>
                  )}
                  {p.hours.length > 0 && (
                    <dl className="ct-time">
                      <dt>{t.fields.hours}</dt>
                      {p.hours.map((h) => <dd key={h}>{h.replace(/\s*-\s*/g, "–")}</dd>)}
                    </dl>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <AwayBand
          id="ct-away"
          label={t.away.label}
          title={t.away.title}
          text={t.away.text}
          links={[
            { href: "/zapitvane", label: t.inquiry, icon: "dot" },
            { href: `mailto:${site.inquiryEmail.default}`, label: site.inquiryEmail.default, icon: "mail" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
