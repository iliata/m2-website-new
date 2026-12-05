import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, PinIcon, SearchIcon } from "@/components/icons";
import { ProductEdit } from "@/components/retail/ProductEdit";
import { brands } from "@/content/brands";
import { rooms, roomProductsHref } from "@/content/rooms";
import { site } from "@/content/site";
import { sections } from "@/config/sections";
import { catalog } from "@/lib/catalog";
import { CategoryTree } from "@/lib/catalog/routes";
import { promoPicks } from "@/lib/catalog/showcase";
import { editorialPicks } from "@/lib/catalog/retail";
import posts from "@/data/posts.json";

export const metadata: Metadata = {
  title: "М2 Флорингс | Подове, врати, стени и баня в София",
  alternates: { canonical: "/" },
  openGraph: { images: ["/img/m2-interior.webp"] },
};

const destinations = ["floors", "doors", "bath", "walls", "outdoor"];
const featuredRooms = ["hol", "kuhnya", "banya", "spalnya"];

export default async function HomePage() {
  const [categories, series] = await Promise.all([catalog.categories(), catalog.listSeries()]);
  const tree = new CategoryTree(categories);
  const featured = editorialPicks(series, tree, 4);
  const offers = promoPicks(series, 4);
  const recent = series.filter((item) => item.categoryId === "cat-430").flatMap((item) => {
    const variant = item.variants.find((option) => option.images.length > 0);
    return variant ? [{ series: item, variant }] : [];
  });
  const stories = posts.slice(0, 3);

  return (
    <>
      <div className="wrap"><Header /></div>
      <main id="main" className="m2-front">
        <section className="m2-hero wrap" aria-labelledby="hero-title">
          <div className="m2-hero-copy">
            <p className="m2-kicker">Подове · Врати · Стени · Баня</p>
            <h1 id="hero-title">Домът започва <em>оттук.</em></h1>
            <p>Открийте материали за вашия ремонт. Вижте ги в собствената си стая или ги разгледайте на живо в нашия шоурум в София.</p>
            <div className="m2-hero-actions">
              <Link href="/shourum" className="btn btn-p">Посетете шоурума <ArrowIcon /></Link>
              <Link href="#start" className="m2-text-link">Започвам ремонт <span aria-hidden="true">↓</span></Link>
            </div>
          </div>
          <div className="m2-hero-photo">
            <Image src="/img/m2-interior.webp" alt="Хол с дъбов паркет в шарка рибена кост и следобедна светлина" fill preload sizes="(max-width: 760px) 100vw, 58vw" />
            <Link href="/vizualizator#snimka" className="m2-photo-link"><span>Вижте го у дома<small>Пробвайте със своя снимка</small></span><ArrowIcon /></Link>
          </div>
        </section>

        <div className="m2-catalog-strip wrap" aria-label="Бърз достъп до каталога">
          <div className="m2-category-links">
            {destinations.map((id) => {
              const section = sections.find((item) => item.id === id)!;
              return <Link key={id} href={section.href}>{section.label}<span aria-hidden="true">↗</span></Link>;
            })}
          </div>
          <form action="/tarsene" className="m2-inline-search" role="search">
            <input name="q" aria-label="Търсене в каталога" placeholder="Търсете продукт или марка" required />
            <button type="submit" aria-label="Търсете"><SearchIcon /></button>
          </form>
        </div>

        <section id="start" className="m2-section wrap">
          <div className="m2-section-head">
            <div><p className="m2-kicker">Започвам ремонт</p><h2>Коя стая <em>обновявате?</em></h2></div>
            <Link href="/pomeshtenia" className="m2-text-link">Разгледайте 3D къщата <ArrowIcon /></Link>
          </div>
          <div className="m2-rooms">
            {featuredRooms.map((id) => {
              const room = rooms.find((item) => item.id === id)!;
              return <Link href={roomProductsHref(room.id)} className="m2-room" key={id}>
                <span className="m2-room-photo"><Image src={`/house/rooms/${id}.jpg`} alt="" fill sizes="(max-width: 640px) 50vw, 26vw" /></span>
                <span className="m2-room-label">{room.label} <ArrowIcon /></span>
              </Link>;
            })}
          </div>
          <p className="m2-room-help">Колебаете се кой материал е подходящ? <Link href="/pomoshtnik">Отговорете на няколко въпроса <span aria-hidden="true">↗</span></Link></p>
        </section>

        <section className="m2-studio">
          <div className="wrap m2-studio-inner">
            <div className="m2-studio-picture"><Image src="/visualizer/rooms/kuhnya/beauty.jpg" alt="Примерна кухня за пробване на различни настилки" fill sizes="(max-width: 760px) 100vw, 55vw" /></div>
            <div>
              <p className="m2-kicker">Визуализатор</p>
              <h2>Пробвайте <em>във вашата стая.</em></h2>
              <p>Качете снимка и пробвайте различни подове, облицовки, врати и санитария. Запазете любимия вариант и поискайте оферта.</p>
              <Link className="btn m2-light-btn" href="/vizualizator#snimka">Качете снимка <ArrowIcon /></Link>
            </div>
          </div>
        </section>

        <section className="m2-section wrap">
          <div className="m2-section-head"><div><p className="m2-kicker">Каталог</p><h2>Колекции <em>на фокус.</em></h2></div><Link className="m2-text-link" href="/produkti">Към каталога <ArrowIcon /></Link></div>
          <ProductEdit picks={featured} tree={tree} />
        </section>

        {recent.length > 0 && <section className="m2-section m2-recent">
          <div className="wrap">
            <div className="m2-section-head"><div><p className="m2-kicker">Ново в каталога</p><h2>Врати <em>Venus.</em></h2></div><Link className="m2-text-link" href="/vrati?vid=venus-novosti-2026">Вижте колекцията <ArrowIcon /></Link></div>
            <ProductEdit picks={recent} tree={tree} />
          </div>
        </section>}

        <section className="m2-section m2-offers">
          <div className="wrap">
            <div className="m2-section-head"><h2>Промоции</h2><Link className="m2-text-link" href="/kategorii/promotsii">Всички промоции <ArrowIcon /></Link></div>
            <ProductEdit picks={offers} tree={tree} />
          </div>
        </section>

        <section className="m2-section wrap">
          <div className="m2-section-head"><h2>Идеи <em>за ремонта.</em></h2><Link className="m2-text-link" href="/blog">Към блога <ArrowIcon /></Link></div>
          <div className="m2-story-grid">
            {stories.map((post) => <Link className="m2-story" key={post.slug} href={`/blog/${post.slug}`}>
              {post.image && <span className="m2-story-image"><Image src={post.image} fill alt="" sizes="(max-width: 700px) 95vw, 33vw" /></span>}
              <strong>{post.title}</strong><ArrowIcon />
            </Link>)}
          </div>
        </section>

        <section className="m2-brand-band wrap" aria-labelledby="brand-title">
          <h2 id="brand-title" className="m2-kicker">Марки в каталога</h2>
          <ul>{brands.map((brand) => <li key={brand}><Link href={`/tarsene?q=${encodeURIComponent(brand)}`}>{brand}</Link></li>)}</ul>
        </section>

        <section id="shourum" className="m2-section m2-visit">
          <div className="wrap m2-visit-inner">
            <div><p className="m2-kicker">Шоурум · София</p><h2>Вижте материалите <em>на живо.</em></h2></div>
            <div><p><PinIcon /> {site.showroom.address}</p><p>Пн–Пт 09:00–18:30 · Сб 10:00–16:00</p>
              <Link href="/shourum" className="btn btn-p">Планирайте посещение <ArrowIcon /></Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
