/**
 * Началната страница (DECISIONS.md, 2026-12-06): чувство → материали → визуализатор → помещения →
 * доказателства → шоурум. Текстовете са в content/front.ts, продуктите идват от каталога.
 */
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { ProductEdit } from "@/components/retail/ProductEdit";
import { sections } from "@/config/sections";
import { brands } from "@/content/brands";
import { conceptA, conceptB, conceptC, conceptPhotos, conceptText } from "@/content/concepts";
import { frontBrands, frontFacts, frontHero, frontMaterials, frontOffers, frontProofs, frontRooms, frontStory, frontTry, frontVisit } from "@/content/front";
import { rooms } from "@/content/rooms";
import { hoursShort, site } from "@/content/site";
import posts from "@/data/posts.json";
import { catalog } from "@/lib/catalog";
import { priceText, variantName } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { promoPicks } from "@/lib/catalog/showcase";
import { HeroA, type PartTag } from "./concepts/HeroA";
import { HeroB } from "./concepts/HeroB";
import { HeroC, type FanStrip } from "./concepts/HeroC";
import type { ConceptCopy } from "./concepts/shared";
import { FrontHero, type HeroStep } from "./FrontHero";
import { RevealRoot, TryFloors, type TryFloor } from "./FrontMotion";
import "@/styles/front.css";
import "@/styles/concepts.css";

export type Concept = "a" | "b" | "c";
/** 7319 → „7 000“ */
const thousands = (n: number) => `${Math.floor(n / 1000)} 000`;
const spaced = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");

const departments = ["floors", "walls", "doors", "bath", "outdoor"].map((id) => sections.find((s) => s.id === id)!);

const Title = ({ lines, as: Tag = "h2", id }: { lines: readonly string[]; as?: "h2" | "p"; id?: string }) => (
  <Tag id={id} className="fx-title" data-rv="lines">
    {lines.map((line, i) => <span key={line} className="fx-line" style={{ "--i": i } as React.CSSProperties}><span>{line}</span></span>)}
  </Tag>
);

/** Нарисувани с код знаци за доказателствата: мостра, рулетка, чук, палет. */
const proofIcons: Record<string, React.ReactNode> = {
  import: <path d="M4 17l8-11 8 11M7.5 17v3h9v-3M12 6v14" />,
  measure: <><rect x="3" y="8" width="18" height="8" rx="2" /><path d="M7 8v3M11 8v4M15 8v3M19 8v2" /></>,
  install: <><path d="M14 4l6 6-3 3-6-6z" /><path d="M11 7L4 14l3 3 7-7M5 20h14" /></>,
  stock: <><path d="M3 9l9-5 9 5v10H3z" /><path d="M8 19v-6h8v6M8 13h8" /></>,
};

export async function Front({ concept }: { concept?: Concept } = {}) {
  const [categories, series] = await Promise.all([catalog.categories(), catalog.listSeries()]);
  const tree = new CategoryTree(categories);

  // Стъпките на първия екран: име, цена и адрес идват от каталога.
  const found = await Promise.all(frontHero.steps.map((s) => catalog.getVariant(s.variantId)));
  const steps: HeroStep[] = [];
  frontHero.steps.forEach((s, i) => {
    const hit = found[i];
    if (!hit) return;
    const name = variantName(hit.series, hit.variant);
    const price = hit.variant.price ? priceText(hit.variant.price) : null;
    const href = seriesHref(hit.series, tree, hit.variant);
    steps.push({ kind: s.kind, name, price, href, image: s.image });
  });
  const tried = await Promise.all(frontTry.floors.map((f) => catalog.getVariant(f.variantId)));
  const floors: TryFloor[] = frontTry.floors.flatMap((f, i) => {
    const hit = tried[i];
    if (!hit) return [];
    return [{
      id: hit.variant.id,
      name: variantName(hit.series, hit.variant),
      price: hit.variant.price ? priceText(hit.variant.price) : null,
      href: seriesHref(hit.series, tree, hit.variant),
      room: f.image,
      swatch: hit.variant.images[0] ?? null,
    }];
  });

  // Концепциите за първия екран: броят продукти и имената идват от каталога.
  let conceptHero: React.ReactNode = null;
  if (concept) {
    const counts = new Map<string, number>();
    let total = 0;
    for (const s of series) { counts.set(s.sectionId, (counts.get(s.sectionId) ?? 0) + s.variants.length); total += s.variants.length; }
    const copy = (title: readonly string[]): ConceptCopy => ({
      label: conceptText.label,
      title,
      lead: conceptText.lead.replace("{total}", thousands(total)),
      primary: conceptText.primary,
      secondary: conceptText.secondary,
      tryLink: conceptText.tryLink,
      catsLabel: conceptText.catsLabel,
      cats: departments.map((d) => ({ id: d.id, label: d.label, href: d.href, count: spaced(counts.get(d.id) ?? 0), photo: conceptPhotos[d.id] })),
    });
    const resolve = async (id: string) => {
      const hit = await catalog.getVariant(id);
      if (!hit) return null;
      return { id, name: variantName(hit.series, hit.variant), price: hit.variant.price ? priceText(hit.variant.price) : null, href: seriesHref(hit.series, tree, hit.variant) };
    };
    if (concept === "a") {
      const hits = await Promise.all(conceptA.parts.map((p) => resolve(p.variantId)));
      const parts: PartTag[] = conceptA.parts.flatMap((p, i) => (hits[i] ? [{ kind: p.kind, ...hits[i]! }] : []));
      conceptHero = <HeroA copy={copy(conceptA.title)} hint={conceptA.hint} parts={parts} />;
    } else if (concept === "b") {
      conceptHero = <HeroB copy={copy(conceptB.title)} hint={conceptB.hint} products={conceptText.products} />;
    } else {
      const hits = await Promise.all(conceptC.strips.map(resolve));
      const strips: FanStrip[] = hits.flatMap((h) => (h ? [{ ...h, image: `/img/concepts/strip-${h.id}.webp` }] : []));
      conceptHero = <HeroC copy={copy(conceptC.title)} hint={conceptC.hint} fanLabel={conceptC.fanLabel} strips={strips} start={conceptC.start} />;
    }
  }

  const offers = promoPicks(series, 4);
  const story = posts.find((p) => p.slug === frontStory.slug);
  const facts = frontFacts.filter((f) => f.value);
  const media = frontVisit.media ?? frontVisit.fallback;

  return (
    <>
      <RevealRoot />
      <Header variant={concept ? "solid" : "over"} />
      <main id="main" className="fx">
        {conceptHero ?? <FrontHero {...frontHero} steps={steps} address={site.showroom.address} hours={hoursShort} />}
        {concept && (
          <nav className="hc-switch" aria-label={conceptText.switcher.label}>
            {conceptText.switcher.items.map((c) => <Link key={c.id} prefetch={false} href={`/hero-${c.id}`} aria-current={c.id === concept ? "page" : undefined}>{c.name}</Link>)}
          </nav>
        )}

        <section className="fx-proofs wrap" aria-label="Защо М2 Флорингс">
          <ul>
            {frontProofs.map((p, i) => (
              <li key={p.id} data-rv style={{ "--i": i } as React.CSSProperties}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{proofIcons[p.id]}</svg>
                <div><strong>{p.title}</strong><span>{p.text}</span></div>
              </li>
            ))}
          </ul>
          {facts.length > 0 && <dl className="fx-facts">{facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
        </section>

        <section className="fx-materials wrap" aria-labelledby="fx-materials">
          <div className="fx-head">
            <div>
              <p className="fx-label" data-rv>{frontMaterials.label}</p>
              <Title id="fx-materials" lines={frontMaterials.title} />
            </div>
            <div className="fx-head-side" data-rv>
              <p>{frontMaterials.text}</p>
              <Link prefetch={false} href={frontMaterials.all.href} className="fx-link">{frontMaterials.all.label} <ArrowIcon /></Link>
            </div>
          </div>
          <div className="fx-mosaic">
            {departments.map((d, i) => (
              <Link key={d.id} prefetch={false} href={d.href} className="fx-tile" data-rv="rise" style={{ "--i": i } as React.CSSProperties}>
                <span className="fx-tile-photo">{d.image && <Image src={d.image.src} alt={d.image.alt} fill sizes="(max-width: 760px) 92vw, 40vw" quality={70} />}</span>
                <span className="fx-tile-copy">
                  <span className="fx-tile-name">{d.label}</span>
                  <span className="fx-tile-note">{d.tagline}</span>
                </span>
                <span className="fx-tile-go" aria-hidden="true"><ArrowIcon /></span>
              </Link>
            ))}
          </div>
        </section>

        <section className="fx-try" aria-labelledby="fx-try">
          <div className="wrap fx-try-inner">
            <div className="fx-try-copy">
              <p className="fx-label" data-rv>{frontTry.label}</p>
              <Title id="fx-try" lines={frontTry.title} />
              <p className="fx-text" data-rv>{frontTry.text}</p>
              <ol className="fx-steps">
                {frontTry.steps.map((s, i) => <li key={s} data-rv style={{ "--i": i } as React.CSSProperties}><span>{i + 1}</span>{s}</li>)}
              </ol>
              <Link prefetch={false} href={frontTry.action.href} className="fx-btn fx-btn-wine" data-rv>{frontTry.action.label} <ArrowIcon /></Link>
            </div>
            <div data-rv="rise"><TryFloors floors={floors} alt={frontHero.base.alt} hint={frontTry.hint} /></div>
          </div>
        </section>

        <section className="fx-rooms" aria-labelledby="fx-rooms">
          <div className="wrap fx-head">
            <div>
              <p className="fx-label" data-rv>{frontRooms.label}</p>
              <Title id="fx-rooms" lines={frontRooms.title} />
            </div>
            <div className="fx-head-side" data-rv>
              <p>{frontRooms.text}</p>
              <Link prefetch={false} href={frontRooms.house.href} className="fx-link">{frontRooms.house.label} <ArrowIcon /></Link>
            </div>
          </div>
          <div className="fx-rail" data-rv="rise">
            {rooms.map((r) => (
              <Link key={r.id} prefetch={false} href={`/pomeshtenia/${r.id}`} className="fx-room">
                <span className="fx-room-photo"><Image src={`/house/rooms/${r.id}.jpg`} alt="" fill sizes="(max-width: 760px) 74vw, 30vw" quality={70} /></span>
                <span className="fx-room-name">{r.label} <ArrowIcon /></span>
                <span className="fx-room-suits">{r.suits.join(" · ")}</span>
              </Link>
            ))}
          </div>
        </section>

        {offers.length > 0 && (
          <section className="fx-offers wrap" aria-labelledby="fx-offers">
            <div className="fx-head">
              <div>
                <p className="fx-label" data-rv>{frontOffers.label}</p>
                <Title id="fx-offers" lines={frontOffers.title} />
              </div>
              <Link prefetch={false} href={frontOffers.all.href} className="fx-link" data-rv>{frontOffers.all.label} <ArrowIcon /></Link>
            </div>
            <div data-rv="rise"><ProductEdit picks={offers} tree={tree} /></div>
          </section>
        )}

        <section className="fx-brands" aria-label={frontBrands.label}>
          <p className="fx-label wrap">{frontBrands.label}</p>
          <div className="fx-marquee">
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1}>
                {brands.map((b) => <li key={b}><Link prefetch={false} tabIndex={copy === 1 ? -1 : undefined} href={`/tarsene?q=${encodeURIComponent(b)}`}>{b}</Link></li>)}
              </ul>
            ))}
          </div>
        </section>

        {story && (
          <section className="fx-story wrap" aria-labelledby="fx-story">
            <Link prefetch={false} href={`/blog/${story.slug}`} className="fx-story-photo" data-rv="rise" aria-label={frontStory.action}>
              <Image src={frontStory.image.src} alt={frontStory.image.alt} fill sizes="(max-width: 760px) 92vw, 56vw" quality={72} />
            </Link>
            <div className="fx-story-copy">
              <p className="fx-label" data-rv>{frontStory.label}</p>
              <Title id="fx-story" lines={frontStory.title} />
              <p className="fx-text" data-rv>{frontStory.text}</p>
              <Link prefetch={false} href={`/blog/${story.slug}`} className="fx-link" data-rv>{frontStory.action} <ArrowIcon /></Link>
            </div>
          </section>
        )}

        <section id="shourum" className="fx-visit" aria-labelledby="fx-visit">
          <div className="wrap fx-visit-inner">
            <div className="fx-visit-copy">
              <p className="fx-label" data-rv>{frontVisit.label}</p>
              <Title id="fx-visit" lines={frontVisit.title} />
              <p className="fx-text" data-rv>{frontVisit.text}</p>
              <div className="fx-visit-actions" data-rv>
                <Link prefetch={false} href={frontVisit.primary.href} className="fx-btn fx-btn-light">{frontVisit.primary.label} <ArrowIcon /></Link>
                <a href={site.phone.href} className="fx-btn fx-btn-glass"><PhoneIcon /> {site.phone.display}</a>
              </div>
            </div>
            <div className="fx-visit-card" data-rv="rise">
              {/* Място за истинска снимка или видео от шоурума: content/front.ts → frontVisit.media */}
              <span className="fx-visit-photo"><Image src={media.src} alt={media.alt} fill sizes="(max-width: 760px) 92vw, 40vw" quality={70} /></span>
              <div className="fx-visit-info">
                <a href={site.showroom.mapUrl} target="_blank" rel="noopener noreferrer" className="fx-visit-address">
                  <PinIcon /> <span>{site.showroom.city}, {site.showroom.address}<small>{frontVisit.directions}</small></span>
                </a>
                <dl>
                  <dt>{frontVisit.hoursTitle}</dt>
                  {site.showroom.hours.map((h) => <dd key={h.days}><span>{h.days}</span><span>{h.time}</span></dd>)}
                </dl>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
