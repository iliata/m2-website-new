import Link from "next/link";
import { sections } from "@/config/sections";
import { footerColumns, legalLinks } from "@/content/navigation";
import { site } from "@/content/site";
import { Logo } from "./Logo";

/** Долната част от макета: тъмна, с колони Продукти, Услуги, Фирмата и Шоурум. */
export function Footer() {
  return (
    <footer className="on-dark m-bar-space mt-section bg-footer-bg text-on-dark">
      <div className="wrap pb-9 pt-18 max-sm:pt-14">
        <div className="flex flex-wrap justify-between gap-x-18 gap-y-12">
          <div className="flex max-w-measure-xs flex-[1_1_var(--m2-basis-260)] flex-col gap-4.5">
            <Logo />
            <p className="text-chip text-footer-fg">{site.tagline}</p>
          </div>
          <FooterColumn title="Продукти" links={sections.map((s) => ({ label: s.label, href: s.href }))} />
          {footerColumns.map((c) => (
            <FooterColumn key={c.title} title={c.title} links={c.links} />
          ))}
          <div className="flex flex-col">
            <p className="lbl mb-2.5 text-footer-label">Шоурум</p>
            <address className="flex flex-col text-chip not-italic text-footer-fg">
              <a href={site.showroom.mapUrl} target="_blank" rel="noopener noreferrer" className="footer-link">
                {site.showroom.city}, {site.showroom.address}
              </a>
              {site.showroom.hours.map((h) => (
                <span key={h.days} className="flex min-h-9 items-center">
                  {h.days} {h.time}
                </span>
              ))}
              <a href={site.phone.href} className="footer-link">
                {site.phone.display}
              </a>
            </address>
          </div>
        </div>
        <div className="mt-16 flex flex-wrap justify-between gap-3 border-t border-footer-divider pt-6 text-small text-footer-label">
          <span>© {site.copyrightYear} М2 Флорингс</span>
          <span className="flex flex-wrap gap-x-4">
            {legalLinks.map((l) => (
              <Link key={l.href} href={l.href} className="inline-flex min-h-control items-center transition-colors duration-(--m2-fast) hover:text-on-dark">
                {l.label}
              </Link>
            ))}
          </span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: readonly { label: string; href: string }[] }) {
  return (
    <div className="flex flex-col">
      <p className="lbl mb-2.5 text-footer-label">{title}</p>
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="footer-link">
          {l.label}
        </Link>
      ))}
    </div>
  );
}
