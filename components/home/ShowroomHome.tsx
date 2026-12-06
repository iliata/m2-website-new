import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, PhoneIcon, SearchIcon } from "@/components/icons";
import { ProductEdit } from "@/components/retail/ProductEdit";
import { EditorialImage } from "@/components/retail/EditorialImage";
import { sections } from "@/config/sections";
import { brands } from "@/content/brands";
import { hoursShort, site } from "@/content/site";
import posts from "@/data/posts.json";
import { catalog } from "@/lib/catalog";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { promoPicks } from "@/lib/catalog/showcase";
import "@/styles/showroom-home.css";

type Version = "v1" | "v2";

const departments = ["floors", "doors", "bath", "walls", "outdoor"].map((id) => sections.find((section) => section.id === id)!);
const roomLinks = [
  ["Хол", "/pomoshtnik?pomeshtenie=hol"],
  ["Кухня", "/pomoshtnik?pomeshtenie=kuhnya"],
  ["Баня", "/pomoshtnik?pomeshtenie=banya"],
  ["Спалня", "/pomoshtnik?pomeshtenie=spalnya"],
];
const doorImages: Record<string, string> = {
  "Врата Prime Miriam": "/img/homepage/prime-miriam.webp",
  "Врата Velia": "/img/homepage/velia.webp",
  "Врата Allcor": "/img/homepage/allcor.webp",
};

function HomeHero({ version }: { version: Version }) {
  if (version === "v2") return <section className="wrap showroom-print-hero" aria-labelledby="home-title">
    <div className="showroom-print-copy">
      <p className="showroom-label">М2 Флорингс · София</p>
      <h1 id="home-title">Домът започва<br />с <em>материала.</em></h1>
      <p>Подове, облицовки, врати и баня. Съчетайте ги още преди ремонта.</p>
      <Link prefetch={false} href="/produkti" className="showroom-action showroom-action-wine">Разгледайте каталога <ArrowIcon /></Link>
      <Link prefetch={false} href="/shourum" className="showroom-link">Посетете шоурума <ArrowIcon /></Link>
    </div>
    <div className="showroom-print-photo">
      <EditorialImage src="/img/homepage/form-at-wood.webp" alt="Дневна с геометрични дървени панели" sizes="(max-width: 760px) 94vw, 58vw" fetchPriority="high" loading="eager" />
    </div>
    <Link prefetch={false} href="/steni" className="showroom-print-caption">Дървени стенни облицовки <ArrowIcon /></Link>
  </section>;

  return <section className="showroom-panorama" aria-labelledby="home-title">
    <div className="showroom-panorama-photo">
      <EditorialImage src="/img/m2-interior.webp" alt="Топла дневна с паркет в рибена кост" sizes="100vw" fetchPriority="high" loading="eager" />
    </div>
    <div className="wrap showroom-panorama-inner">
      <div>
        <p className="showroom-label">Интериорен шоурум · София</p>
        <h1 id="home-title">Материали,<br />които искате <em>да докоснете.</em></h1>
        <div className="showroom-hero-actions">
          <Link prefetch={false} href="/shourum" className="showroom-action showroom-action-light">Посетете шоурума <ArrowIcon /></Link>
          <Link prefetch={false} href="/produkti" className="showroom-link">Разгледайте каталога <ArrowIcon /></Link>
        </div>
      </div>
      <address>{site.showroom.address}</address>
    </div>
  </section>;
}

function HomeSearch() {
  return <div className="wrap showroom-index">
    <nav aria-label="Каталог по категории">
      {departments.map(({ id, href, label }) => <Link prefetch={false} key={id} href={href}>{label}</Link>)}
      <Link prefetch={false} href="/vizualizator">Визуализатор</Link>
    </nav>
    <form className="home-search showroom-search" action="/tarsene" role="search">
      <input type="search" name="q" aria-label="Търсене в каталога" placeholder="Например: светъл под за хол" required />
      <button type="submit" aria-label="Търсете"><SearchIcon /></button>
    </form>
  </div>;
}

function HomeCollections({ version }: { version: Version }) {
  return <section id="home-collections" className="wrap showroom-section">
    <div className="showroom-heading">
      <h2>{version === "v1" ? <>От пода<br />до <em>последния детайл.</em></> : <>Разгледайте <em>материалите.</em></>}</h2>
      <Link prefetch={false} href="/produkti" className="showroom-link">Към целия каталог <ArrowIcon /></Link>
    </div>
    <div className="showroom-collections">
      {departments.map(({ id, image, href, label, tagline }, index) => <Link key={id} prefetch={false} href={href} className="showroom-collection">
        <span className="showroom-photo">{image && <EditorialImage src={image.src} alt="" quality={65}
          sizes={version === "v1" ? `(max-width: 760px) ${index === 0 ? 92 : 45}vw, ${index < 2 ? 48 : 32}vw` : "(max-width: 760px) 45vw, 19vw"} />}</span>
        <span className="showroom-collection-copy"><span>{label}</span><ArrowIcon /></span>
        <span className="showroom-collection-note">{tagline}</span>
      </Link>)}
    </div>
  </section>;
}

function HomeStudio() {
  return <section className="showroom-studio">
    <div className="wrap showroom-studio-inner">
      <div className="showroom-photo"><EditorialImage src="/img/room-floors/room-1.webp" alt="Примерна дневна със светъл дървен под" sizes="(max-width: 760px) 94vw, 53vw" /></div>
      <div className="showroom-studio-copy">
        <p className="showroom-label">Визуализатор</p>
        <h2>Пробвайте у дома.</h2>
        <p>Качете снимка и пробвайте различни подове, облицовки и врати. Запазете любимото съчетание.</p>
        <Link prefetch={false} href="/vizualizator" className="showroom-action showroom-action-light">Отворете визуализатора <ArrowIcon /></Link>
        <nav aria-label="Помещения">{roomLinks.map(([label, href]) => <Link prefetch={false} key={label} href={href}>{label}</Link>)}</nav>
        <Link prefetch={false} href="/pomoshtnik" className="showroom-link">Намерете по стая <ArrowIcon /></Link>
      </div>
    </div>
  </section>;
}

function HomeVisit() {
  return <section id="shourum" className="showroom-visit">
    <div className="wrap showroom-heading">
      <div><p className="showroom-label">Шоурум · София</p><h2>Вижте ги <em>на живо.</em></h2></div>
      <div className="showroom-visit-info">
        <address>{site.showroom.address}</address>
        <p>{hoursShort}</p>
        <div className="showroom-hero-actions">
          <Link prefetch={false} href="/shourum" className="showroom-action showroom-action-light">Планирайте посещение <ArrowIcon /></Link>
          <a className="showroom-link" href={site.phone.href}><PhoneIcon /> {site.phone.display}</a>
        </div>
      </div>
    </div>
  </section>;
}

export async function ShowroomHome({ version }: { version: Version }) {
  const [categories, series] = await Promise.all([catalog.categories(), catalog.listSeries()]);
  const tree = new CategoryTree(categories);
  const offers = promoPicks(series, 4);
  const recent = series.filter((item) => item.categoryId === "cat-430" && doorImages[item.name]).slice(0, 3);
  const story = posts.find((item) => item.slug === "form-at-wood-darveni-3d-paneli-sazdadeni-da-se-dokosvat");
  return <>
    <div className="wrap"><Header /></div>
    <main id="main" className={`showroom-home showroom-${version}`}>
      <HomeHero version={version} />
      <HomeSearch />
      {version === "v2" && <HomeStudio />}
      <HomeCollections version={version} />
      {version === "v1" && <HomeStudio />}
      {recent.length > 0 && <section className="wrap showroom-section showroom-new">
        <div className="showroom-heading">
          <div><p className="showroom-label">Ново в каталога</p><h2>Врати <em>Venus.</em></h2></div>
          <Link prefetch={false} href="/vrati?vid=venus-novosti-2026" className="showroom-link">Вижте колекцията <ArrowIcon /></Link>
        </div>
        <div className="showroom-new-grid">
          {recent.map((item) => <Link key={item.id} prefetch={false} href={seriesHref(item, tree)} className="showroom-collection">
            <span className="showroom-photo"><EditorialImage src={doorImages[item.name]} alt="" sizes="(max-width: 760px) 46vw, 33vw" /></span>
            <span className="showroom-collection-copy"><span>{item.name}</span><ArrowIcon /></span>
          </Link>)}
        </div>
      </section>}
      {offers.length > 0 && <section className="showroom-offers">
        <div className="wrap showroom-section">
          <div className="showroom-heading"><h2>Промоции</h2><Link prefetch={false} href="/kategorii/promotsii" className="showroom-link">Всички промоции <ArrowIcon /></Link></div>
          <ProductEdit picks={offers} tree={tree} />
        </div>
      </section>}
      {story && <section className="wrap showroom-section showroom-journal">
        <Link prefetch={false} href={`/blog/${story.slug}`} className="showroom-photo" aria-label="Дървени стенни панели Form at Wood"><EditorialImage src="/img/homepage/form-at-wood.webp" alt="" sizes="(max-width: 760px) 92vw, 48vw" /></Link>
        <div>
          <p className="showroom-label">Вдъхновение</p>
          <h2>Дървото <em>по стените.</em></h2>
          <Link prefetch={false} href={`/blog/${story.slug}`} className="showroom-link">Вижте панелите Form at Wood <ArrowIcon /></Link>
        </div>
      </section>}
      <section className="wrap showroom-brands">
        <h2 className="showroom-label">Марки в каталога</h2>
        <ul>{brands.map((brand) => <li key={brand}><Link prefetch={false} href={`/tarsene?q=${encodeURIComponent(brand)}`}>{brand}</Link></li>)}</ul>
      </section>
      <HomeVisit />
    </main>
    <div className="showroom-footer"><Footer /></div>
  </>;
}
