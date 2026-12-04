import { Footer } from "@/components/Footer";
import { Brands } from "@/components/home/Brands";
import { Finder } from "@/components/home/Finder";
import { Hero } from "@/components/home/Hero";
import { NewInShowroom } from "@/components/home/NewInShowroom";
import { RoomsHouse } from "@/components/home/RoomsHouse";
import { SectionsGrid } from "@/components/home/SectionsGrid";
import { ShowroomBlock } from "@/components/home/ShowroomBlock";
import { Strengths } from "@/components/home/Strengths";
import { VisualizerTeaser } from "@/components/home/VisualizerTeaser";
import { hero, newBlock, visualizerBlock } from "@/content/home";
import { catalog } from "@/lib/catalog";
import { cardPrice } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { promoPicks } from "@/lib/catalog/showcase";
import type { Series, Variant } from "@/lib/catalog/types";

/** „Kährs Ranch Rustic Tobiano“ — името на серията и цвета */
const fullName = (s: Series, v: Variant) => (v.colorName && !s.name.includes(v.colorName) ? `${s.name} ${v.colorName}` : s.name);

/** Началната страница по _start/home.html, секция по секция. Продуктите са истински (преглед В5). */
export default async function HomePage() {
  const tree = new CategoryTree(await catalog.categories());
  const link = async (variantId: string) => {
    const found = await catalog.getVariant(variantId);
    return found ? { name: fullName(found.series, found.variant), href: seriesHref(found.series, tree, found.variant), image: found.variant.images[0] } : null;
  };

  const onPhoto = await link(hero.onPhoto.variantId);
  const floors = (
    await Promise.all(visualizerBlock.floors.map(async (f) => ({ ...f, product: await link(f.variantId) })))
  ).flatMap(({ id, swatch, room, product }) => (product ? [{ id, swatch, room, name: product.name, href: product.href }] : []));

  const promos = promoPicks(await catalog.listSeries({ sectionId: "floors" }), newBlock.count).map(({ series, variant }) => ({
    id: series.id,
    name: fullName(series, variant),
    kind: tree.root(series.categoryId)?.name ?? null,
    price: cardPrice({ ...series, variants: [variant], priceFrom: variant.price }),
    image: variant.images[0],
    href: seriesHref(series, tree, variant),
  }));

  return (
    <>
      <Hero onPhoto={onPhoto} />
      <main id="main">
        <Strengths />
        <SectionsGrid />
        <Finder />
        <RoomsHouse />
        {floors.length > 0 && <VisualizerTeaser floors={floors} />}
        {promos.length > 0 && <NewInShowroom items={promos} />}
        <ShowroomBlock />
        <Brands />
      </main>
      <Footer />
    </>
  );
}
