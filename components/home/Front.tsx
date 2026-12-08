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
import { frontBrands, frontHero, frontMaterials, frontProofs, frontRooms, frontTry, frontVisit } from "@/content/front";
import { rooms } from "@/content/rooms";
import { site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { priceText, variantName } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { featuredPicks, promoPicks } from "@/lib/catalog/showcase";
import { blockFilled, homeContent, hoursView, postBySlug, shownFacts } from "@/lib/content";
import { FrontHero, type FanStrip } from "./FrontHero";
import { RevealRoot, TryFloors, type TryFloor } from "./FrontMotion";
import "@/styles/front.css";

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

export async function Front() {
  const [categories, series, home, showroom, facts] = await Promise.all([catalog.categories(), catalog.listSeries(), homeContent(), hoursView("showroom"), shownFacts()]);
  const tree = new CategoryTree(categories);
  const { materials, try: tryBlock, rooms: roomsBlock, offers: offersBlock, banner, story, visit } = home;

  // Първият екран: броят продукти и мострите във ветрилото идват от каталога.
  const counts = new Map<string, number>();
  let total = 0;
  for (const s of series) { counts.set(s.sectionId, (counts.get(s.sectionId) ?? 0) + s.variants.length); total += s.variants.length; }
  const cats = departments.map((d) => ({ id: d.id, label: d.label, href: d.href, tagline: d.tagline, count: spaced(counts.get(d.id) ?? 0), photo: frontMaterials.photos[d.id] }));
  const fanHits = await Promise.all(frontHero.strips.map((f) => catalog.getVariant(f.variantId)));
  const strips: FanStrip[] = frontHero.strips.flatMap((f, i) => {
    const hit = fanHits[i];
    if (!hit) return [];
    return [{
      id: hit.variant.id,
      kind: f.kind,
      name: variantName(hit.series, hit.variant),
      price: hit.variant.price ? priceText(hit.variant.price) : null,
      href: seriesHref(hit.series, tree, hit.variant),
      image: `/img/hero/fan/${f.variantId}.webp`,
    }];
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
      alt: f.alt,
      swatch: hit.variant.images[0] ?? null,
    }];
  });

  // избраните серии от панела; архивирана или скрита серия отпада (панелът показва сигнал), без избрани: промоциите
  const featured = featuredPicks(series, offersBlock.series);
  const offers = featured.length ? featured : promoPicks(series, 4);
  const storyPost = story.action?.href.startsWith("/blog/") ? await postBySlug(story.action.href.slice("/blog/".length)) : null;
  const showStory = blockFilled("story", story) && (!story.action?.href.startsWith("/blog/") || !!storyPost);
  const showBanner = blockFilled("banner", banner);
  const media = visit.image;
  const { loc } = showroom;

  return (
    <>
      <RevealRoot />
      <Header />
      <main id="main" className="fx">
        <FrontHero {...frontHero} lead={frontHero.lead.replace("{total}", thousands(total))} cats={cats} strips={strips} />

        <section className="fx-cats" aria-labelledby="fx-materials">
          <div className="wrap fx-head">
            <div>
              <p className="fx-label" data-rv>{materials.label}</p>
              <Title id="fx-materials" lines={materials.title} />
            </div>
            <div className="fx-head-side" data-rv>
              <p>{materials.text}</p>
              <Link prefetch={false} href={materials.link.href} className="fx-link">{materials.link.label} <ArrowIcon /></Link>
            </div>
          </div>
          <div className="fx-cat-row">
            {cats.map((c, i) => (
              <Link key={c.id} prefetch={false} href={c.href} className="fx-cat" data-rv="deal" style={{ "--i": i, "--d": i - 2 } as React.CSSProperties}>
                <span className="fx-cat-photo">{c.photo && <Image src={c.photo.src} alt={c.photo.alt} fill sizes="(max-width: 760px) 62vw, 19vw" quality={75} />}</span>
                <span className="fx-cat-copy">
                  <span className="fx-cat-name">{c.label}</span>
                  <span className="fx-cat-note">{c.tagline}</span>
                  <span className="fx-cat-count">{c.count} {frontMaterials.products}</span>
                  <span className="fx-cat-go" aria-hidden="true"><ArrowIcon /></span>
                </span>
              </Link>
            ))}
          </div>
        </section>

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

        <section className="fx-try" aria-labelledby="fx-try">
          <div className="wrap fx-try-inner">
            <div className="fx-try-copy">
              <p className="fx-label" data-rv>{tryBlock.label}</p>
              <Title id="fx-try" lines={tryBlock.title} />
              <p className="fx-text" data-rv>{tryBlock.text}</p>
              <ol className="fx-steps">
                {frontTry.steps.map((s, i) => <li key={s} data-rv style={{ "--i": i } as React.CSSProperties}><span>{i + 1}</span>{s}</li>)}
              </ol>
              <Link prefetch={false} href={tryBlock.action.href} className="fx-btn fx-btn-wine" data-rv>{tryBlock.action.label} <ArrowIcon /></Link>
            </div>
            <div data-rv="rise"><TryFloors floors={floors} hint={frontTry.hint} /></div>
          </div>
        </section>

        <section className="fx-rooms" aria-labelledby="fx-rooms">
          <div className="wrap fx-head">
            <div>
              <p className="fx-label" data-rv>{roomsBlock.label}</p>
              <Title id="fx-rooms" lines={roomsBlock.title} />
            </div>
            <div className="fx-head-side" data-rv>
              <p>{roomsBlock.text}</p>
              <Link prefetch={false} href={frontRooms.house.href} className="fx-link">{frontRooms.house.label} <ArrowIcon /></Link>
              <Link prefetch={false} href={frontRooms.helper.href} className="fx-link">{frontRooms.helper.label} <ArrowIcon /></Link>
            </div>
          </div>
          <div className="fx-rail" data-rv="rise">
            {rooms.map((r) => (
              <Link key={r.id} prefetch={false} href={`/pomeshtenia/${r.id}`} className="fx-room">
                <span className="fx-room-photo"><Image src={frontRooms.photos[r.id].src} alt={frontRooms.photos[r.id].alt} fill sizes="(max-width: 760px) 74vw, 30vw" quality={65} /></span>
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
                <p className="fx-label" data-rv>{offersBlock.label}</p>
                <Title id="fx-offers" lines={offersBlock.title} />
              </div>
              <Link prefetch={false} href={offersBlock.link.href} className="fx-link" data-rv>{offersBlock.link.label} <ArrowIcon /></Link>
            </div>
            <div data-rv="rise"><ProductEdit picks={offers} tree={tree} /></div>
          </section>
        )}

        {showBanner && banner.image && banner.action && (
          <section className="fx-story wrap" aria-labelledby="fx-banner">
            <Link prefetch={false} href={banner.action.href} className="fx-story-photo" data-rv="rise" aria-label={banner.action.label}>
              <Image src={banner.image.src} alt={banner.image.alt} fill sizes="(max-width: 760px) 92vw, 56vw" quality={75} />
            </Link>
            <div className="fx-story-copy">
              {banner.label && <p className="fx-label" data-rv>{banner.label}</p>}
              <Title id="fx-banner" lines={banner.title} />
              {banner.text && <p className="fx-text" data-rv>{banner.text}</p>}
              <Link prefetch={false} href={banner.action.href} className="fx-link" data-rv>{banner.action.label} <ArrowIcon /></Link>
            </div>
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

        {showStory && story.image && story.action && (
          <section className="fx-story wrap" aria-labelledby="fx-story">
            <Link prefetch={false} href={story.action.href} className="fx-story-photo" data-rv="rise" aria-label={story.action.label}>
              <Image src={story.image.src} alt={story.image.alt} fill sizes="(max-width: 760px) 92vw, 56vw" quality={75} />
            </Link>
            <div className="fx-story-copy">
              <p className="fx-label" data-rv>{story.label}</p>
              <Title id="fx-story" lines={story.title} />
              <p className="fx-text" data-rv>{story.text}</p>
              <Link prefetch={false} href={story.action.href} className="fx-link" data-rv>{story.action.label} <ArrowIcon /></Link>
            </div>
          </section>
        )}

        <section id="shourum" className="fx-visit" aria-labelledby="fx-visit">
          <div className="wrap fx-visit-inner">
            <div className="fx-visit-copy">
              <p className="fx-label" data-rv>{visit.label}</p>
              <Title id="fx-visit" lines={visit.title} />
              <p className="fx-text" data-rv>{visit.text}</p>
              <div className="fx-visit-actions" data-rv>
                <Link prefetch={false} href={visit.action.href} className="fx-btn fx-btn-light">{visit.action.label} <ArrowIcon /></Link>
                <a href={site.phone.href} className="fx-btn fx-btn-glass"><PhoneIcon /> {site.phone.display}</a>
              </div>
            </div>
            <div className="fx-visit-card" data-rv="rise">
              {/* Място за истинска снимка или видео от шоурума: content/front.ts → frontVisit.media */}
              <span className="fx-visit-photo"><Image src={media.src} alt={media.alt} fill sizes="(max-width: 760px) 92vw, 40vw" quality={65} /></span>
              <div className="fx-visit-info">
                <a href={loc.mapUrl} target="_blank" rel="noopener noreferrer" className="fx-visit-address">
                  <PinIcon /> <span>{loc.city}, {loc.address}<small>{frontVisit.directions}</small></span>
                </a>
                <dl>
                  <dt>{frontVisit.hoursTitle}</dt>
                  {[...showroom.rows, ...showroom.extra].map((h) => <dd key={h.days}><span>{h.days}</span><span>{h.time}</span></dd>)}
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
