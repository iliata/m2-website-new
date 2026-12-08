/** Общи части на „Шоурум“, „За нас“ и блога: заглавие на редове, доказателства, блок за шоурума. */
import Image from "next/image";
import Link from "next/link";
import { ArrowIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { frontProofs } from "@/content/front";
import { faqLabels, visitBand, visitVariants, type VisitVariant } from "@/content/pages";
import { site } from "@/content/site";
import { hoursView } from "@/lib/content";

export const Lines = ({ lines, as: Tag = "h2", id, className = "fx-title" }: { lines: readonly string[]; as?: "h1" | "h2"; id?: string; className?: string }) => (
  <Tag id={id} className={className} data-rv={Tag === "h1" ? undefined : "lines"}>
    {lines.map((line, i) => <span key={line} className="fx-line" style={{ "--i": i } as React.CSSProperties}><span>{line}</span>{" "}</span>)}
  </Tag>
);

const proofIcons: Record<string, React.ReactNode> = {
  import: <path d="M4 17l8-11 8 11M7.5 17v3h9v-3M12 6v14" />,
  measure: <><rect x="3" y="8" width="18" height="8" rx="2" /><path d="M7 8v3M11 8v4M15 8v3M19 8v2" /></>,
  install: <><path d="M14 4l6 6-3 3-6-6z" /><path d="M11 7L4 14l3 3 7-7M5 20h14" /></>,
  stock: <><path d="M3 9l9-5 9 5v10H3z" /><path d="M8 19v-6h8v6M8 13h8" /></>,
};

export function Proofs() {
  return (
    <section className="fx-proofs wrap" aria-label="Защо М2 Флорингс">
      <ul>
        {frontProofs.map((p, i) => (
          <li key={p.id} data-rv style={{ "--i": i } as React.CSSProperties}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{proofIcons[p.id]}</svg>
            <div><strong>{p.title}</strong><span>{p.text}</span></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Бордо блокът с адреса и работното време, както в края на началната страница; текстът и снимката са според
 * страницата. Адресът и часовете са на обекта „Шоурум“ от панела (изключенията за следващите две седмици отдолу).
 */
export async function VisitBand({ variant = "default" }: { variant?: VisitVariant }) {
  const { title, text, photo: media } = visitVariants[variant];
  const { loc, rows, extra } = await hoursView("showroom");
  return (
    <section className="fx-visit pg-visit" aria-labelledby="pg-visit">
      <div className="wrap fx-visit-inner">
        <div className="fx-visit-copy">
          <p className="fx-label" data-rv>{visitBand.label}</p>
          <Lines id="pg-visit" lines={title} />
          <p className="fx-text" data-rv>{text}</p>
          <div className="fx-visit-actions" data-rv>
            <Link prefetch={false} href={visitBand.primary.href} className="fx-btn fx-btn-light">{visitBand.primary.label} <ArrowIcon /></Link>
            <a href={site.phone.href} className="fx-btn fx-btn-glass"><PhoneIcon /> {site.phone.display}</a>
          </div>
        </div>
        <div className="fx-visit-card" data-rv="rise">
          <span className="fx-visit-photo"><Image src={media.src} alt={media.alt} fill sizes="(max-width: 760px) 92vw, 40vw" quality={65} /></span>
          <div className="fx-visit-info">
            <a href={loc.mapUrl} target="_blank" rel="noopener noreferrer" className="fx-visit-address">
              <PinIcon /> <span>{loc.city}, {loc.address}<small>{visitBand.directions}</small></span>
            </a>
            <dl>
              <dt>{visitBand.hoursTitle}</dt>
              {[...rows, ...extra].map((h) => <dd key={h.days}><span>{h.days}</span><span>{h.time}</span></dd>)}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Въпроси и отговори като отварящи се редове (без скрипт: <details>). */
export function Faq({ items, id }: { items: readonly { q: string; a: string }[]; id: string }) {
  if (!items.length) return null;
  return (
    <section className="wrap pg-faq" aria-labelledby={id}>
      <div className="pg-faq-head">
        <p className="fx-label" data-rv>{faqLabels.label}</p>
        <Lines id={id} lines={faqLabels.title} />
      </div>
      <div className="pg-faq-list">
        {items.map((f, i) => (
          <details key={f.q} data-rv style={{ "--i": i } as React.CSSProperties}>
            <summary><span>{f.q}</span><span className="pg-faq-icon" aria-hidden="true" /></summary>
            <div className="pg-faq-a" dangerouslySetInnerHTML={{ __html: f.a }} />
          </details>
        ))}
      </div>
    </section>
  );
}

type AwayLink = { href: string; label: string; icon: "phone" | "mail" | "dot"; external?: boolean };

/** Бордо блокът „Ако не можете да дойдете“ с големи връзки; ползва се и в „Контакти“ и „Работи с нас“. */
export function AwayBand({ id, label, title, text, links }: { id: string; label: string; title: readonly string[]; text: string; links: AwayLink[] }) {
  const icon = (l: AwayLink) => (l.icon === "phone" ? <PhoneIcon /> : l.icon === "mail" ? <MailIcon /> : <span className="sr-big-dot" aria-hidden="true" />);
  return (
    <section className="sr-away" aria-labelledby={id}>
      <div className="wrap sr-away-inner">
        <div>
          <p className="fx-label" data-rv>{label}</p>
          <Lines id={id} lines={title} />
          <p className="fx-text" data-rv>{text}</p>
        </div>
        <div className="sr-away-actions" data-rv>
          {links.map((l) => l.href.startsWith("/")
            ? <Link key={l.href} prefetch={false} href={l.href} className="sr-big-link">{icon(l)}<span>{l.label}</span><ArrowIcon /></Link>
            : <a key={l.href} href={l.href} className="sr-big-link" {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{icon(l)}<span>{l.label}</span><ArrowIcon /></a>)}
        </div>
      </div>
    </section>
  );
}

const MailIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6.5l8.5 6.5 8.5-6.5" /></svg>
);
