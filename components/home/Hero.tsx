import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/Header";
import { ArrowIcon, CubeIcon } from "@/components/icons";
import { hero } from "@/content/home";
import { placeholderImages } from "@/content/placeholder-images";

/**
 * Първият екран: рамка 12 px, радиус 22, снимката се отдалечава 1.09 → 1 за 9 s, менюто върху снимката.
 * Картата долу вдясно води до истинска серия, най-близка до пода на снимката (преглед В5).
 */
export function Hero({ onPhoto }: { onPhoto: { name: string; href: string; image?: string } | null }) {
  const img = placeholderImages.hero;
  return (
    <div className="p-hero-frame">
      <section className="relative flex min-h-hero-min flex-col justify-between overflow-hidden rounded-hero bg-hero-fallback text-on-dark">
        <Image src={img.src} alt={img.alt} fill priority sizes="100vw" className="drift object-cover" />
        <div aria-hidden="true" className="hero-shade absolute inset-0" />

        <div className="relative px-gutter pt-hero-top">
          <Header variant="over" />
        </div>

        <div className="relative flex flex-wrap items-end justify-between gap-8 px-gutter pb-hero-bottom pt-16">
          <div className="flex max-w-hero-text flex-col gap-6">
            <h1 className="up d1 text-hero">
              {hero.title[0]}
              <br />
              {hero.title[1]}
            </h1>
            <p className="up d2 max-w-lead text-lead text-hero-sub">{hero.lead}</p>
            <div className="up d3 flex flex-wrap gap-3 max-sm:flex-col">
              <Link href={hero.primary.href} className="btn btn-w">
                {hero.primary.label}
              </Link>
              <Link href={hero.secondary.href} className="btn btn-g">
                <CubeIcon /> {hero.secondary.label}
              </Link>
            </div>
          </div>

          {onPhoto && (
          <Link
            href={onPhoto.href}
            className="up d4 flex items-center gap-3.5 rounded-card bg-glass py-2.5 pl-2.5 pr-4.5 text-fg max-sm:w-full"
          >
            <span className="relative size-hero-thumb flex-none overflow-hidden rounded-thumb bg-surface">
              {onPhoto.image && <Image src={onPhoto.image} alt="" fill sizes="60px" className="object-cover" />}
            </span>
            <span className="flex flex-1 flex-col">
              <span className="text-small text-fg-secondary">{hero.onPhoto.label}</span>
              <span className="font-medium">{onPhoto.name}</span>
            </span>
            <span className="arr ml-2">
              <ArrowIcon />
            </span>
          </Link>
          )}
        </div>
      </section>
    </div>
  );
}
