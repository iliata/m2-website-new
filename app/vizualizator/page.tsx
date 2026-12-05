import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import type { VizFloor } from "@/components/visualizer/types";
import { PhotoStudio } from "@/components/visualizer/PhotoStudio";
import { studioMaterials } from "@/lib/visualizer/studio-catalog";
import { Visualizer } from "@/components/visualizer/Visualizer";
import { materialLabels, toneLabels } from "@/content/characteristics";
import { site } from "@/content/site";
import { visualizerText } from "@/content/visualizer";
import { catalog } from "@/lib/catalog";
import { priceText, toneOf } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { sampleRooms, visualizerFloors } from "@/lib/catalog/visualizer";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = {
  title: `${visualizerText.title} — ${site.name}`,
  description: "Пробвайте подове, облицовки, врати и санитария върху снимка на вашата стая.",
  alternates: { canonical: "/vizualizator" },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Визуализаторът (Фаза 4): примерните стаи + своя снимка, изборът на под и резултатът. */
export default async function VisualizerPage({ searchParams }: Props) {
  const params = await searchParams;
  const [list, rooms, categories, materials] = await Promise.all([visualizerFloors(), sampleRooms(), catalog.categories(), studioMaterials(one(params.material))]);
  const tree = new CategoryTree(categories);
  const floors: VizFloor[] = list.map(({ series: s, variant: v, planks }) => ({
    id: v.id,
    name: s.name,
    colorName: v.colorName ?? undefined,
    kind: s.characteristics.material?.value ?? "",
    tone: toneOf(v),
    brand: s.brand ?? undefined,
    price: v.price ? priceText(v.price) : undefined,
    href: seriesHref(s, tree, v),
    image: v.images[0],
    planks,
  }));
  const posoka = one(params.posoka);

  return (
    <>
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main" className="wrap pt-6 pb-section">
        <h1 className="text-page-title">Пробвайте във вашата стая</h1>
        <p className="mt-4 max-w-measure-xl text-lead text-fg-secondary">Вижте под, стена, врата или санитария в собствената си стая. Изберете вариант и го запазете за оферта.</p>
        <PhotoStudio materials={materials} initialMaterial={one(params.material) ?? one(params.pod)} />
        <details className="m2-demo-studio" open={!!one(params.staya) || (!!one(params.pod) && !one(params.material))}>
          <summary>Примерни стаи и прецизно нареждане на под</summary>
          <Visualizer
          rooms={rooms}
          floors={floors}
          initial={{
            room: one(params.staya),
            floor: one(params.pod),
            angle: posoka === "0" ? 0 : posoka === "90" ? 90 : undefined,
            seed: Number(one(params.podredba)) || undefined,
          }}
          kindLabels={materialLabels}
          toneLabels={toneLabels}
        />
        </details>
      </main>
      <Footer />
    </>
  );
}
