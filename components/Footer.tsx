import Link from "next/link";
import { Logo } from "./Logo";
import { ArrowIcon } from "./icons";
import { sections } from "@/config/sections";
import { site } from "@/content/site";
import { legalLinks } from "@/content/navigation";

const columns = [
  { title: "Каталог", links: sections.filter((section) => section.id !== "pro").map((section) => ({ label: section.label, href: section.href })) },
  { title: "За ремонта", links: [
    { label: "Помещения", href: "/pomeshtenia" },
    { label: "Визуализатор", href: "/vizualizator" },
    { label: "Промоции", href: "/kategorii/promotsii" },
    { label: "Услуги", href: "/uslugi" },
    { label: "Блог", href: "/blog" },
  ] },
];

export function Footer() {
  return (
    <footer className="m2-footer m-bar-space">
      <div className="wrap">
        <div className="m2-footer-grid">
          <div><Logo /><p>{site.tagline}</p></div>
          {columns.map(({ title, links }) => (
            <nav key={title} aria-label={title}><h2>{title}</h2>{links.map(({ label, href }) => <Link prefetch={false} href={href} key={href}>{label}</Link>)}</nav>
          ))}
          <div>
            <h2>Шоурум София</h2>
            <address>
              <Link prefetch={false} href="/shourum">{site.showroom.address} <ArrowIcon /></Link>
              <a href={site.phone.href}>{site.phone.display}</a>
              <Link prefetch={false} href="/kontakti">Всички контакти</Link>
            </address>
          </div>
        </div>
        <div className="m2-footer-bottom">
          <span>© {site.copyrightYear} М2 Флорингс</span>
          <Link prefetch={false} href="/za-nas">За нас</Link>
          {legalLinks.map((link) => <Link prefetch={false} key={link.href} href={link.href}>{link.label}</Link>)}
        </div>
      </div>
    </footer>
  );
}
