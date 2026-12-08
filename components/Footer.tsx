import Link from "next/link";
import { Logo } from "./Logo";
import { ArrowIcon, PhoneIcon, PinIcon } from "./icons";
import { brands } from "@/content/brands";
import { footerText as t } from "@/content/footer";
import { legalLinks } from "@/content/navigation";
import { site } from "@/content/site";
import { hoursView } from "@/lib/content";
import "@/styles/footer.css";

/**
 * Долната част (шести кръг): три входа (визуализатор, помощник, запитване), карта на шоурума с адрес, карта,
 * работно време и телефон, връзките по колони, марките и правните връзки. Без скрипт и без снимки: бърза е.
 */
export async function Footer() {
  // адресът, картата и часовете на шоурума са от панела (обект „Шоурум“); телефонът е основният на фирмата
  const { loc, rows, extra } = await hoursView("showroom");
  return (
    <footer className="m2-footer ft m-bar-space">
      <div className="wrap">
        <nav className="ft-doors" aria-label={t.doorsLabel}>
          {t.doors.map((d) => (
            <Link prefetch={false} key={d.id} href={d.href} className="ft-door" data-door={d.id}>
              <span className="ft-door-copy"><strong>{d.title}</strong><span>{d.text}</span></span>
              <span className="ft-arrow" aria-hidden="true"><ArrowIcon /></span>
            </Link>
          ))}
        </nav>

        <div className="ft-main">
          <section className="ft-card" aria-labelledby="ft-showroom">
            <p className="ft-label" id="ft-showroom">{t.showroom.label} · {loc.city}</p>
            <a className="ft-address" href={loc.mapUrl} target="_blank" rel="noopener noreferrer">
              <PinIcon /> <span>{loc.address}<small>{t.showroom.map}</small></span>
            </a>
            <dl className="ft-hours" aria-label={t.showroom.hours}>
              {[...rows, ...extra].map((h) => <div key={h.days}><dt>{h.days}</dt><dd>{h.time}</dd></div>)}
            </dl>
            <a className="ft-phone" href={site.phone.href} aria-label={`${t.showroom.phone}: ${site.phone.display}`}><PhoneIcon /> {site.phone.display}</a>
            <a className="ft-mail" href={`mailto:${site.inquiryEmail.default}`} aria-label={`${t.showroom.mail}: ${site.inquiryEmail.default}`}>{site.inquiryEmail.default}</a>
            <Link prefetch={false} href={t.showroom.visitHref} className="ft-visit">{t.showroom.visit} <ArrowIcon /></Link>
          </section>

          <div className="ft-cols">
            {t.columns.map(({ title, links }) => (
              <nav key={title} aria-label={title}>
                <h2 className="ft-label">{title}</h2>
                <ul>{links.map(({ label, href }) => <li key={href}><Link prefetch={false} href={href}>{label}</Link></li>)}</ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="ft-brands">
          <p className="ft-label">{t.brands}</p>
          <ul>{brands.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>

        <div className="ft-bottom">
          <Logo className="ft-logo" />
          <p className="ft-tagline">{site.tagline}</p>
          <div className="ft-legal">
            <span>© {site.copyrightYear} {site.name}</span>
            {legalLinks.map((link) => <Link prefetch={false} key={link.href} href={link.href}>{link.label}</Link>)}
          </div>
        </div>
      </div>
    </footer>
  );
}
