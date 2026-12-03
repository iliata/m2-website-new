import Image from "next/image";
import Link from "next/link";
import { ArrowIcon } from "@/components/icons";
import { sections } from "@/config/sections";
import { sectionsBlock } from "@/content/home";
import { placeholderImages } from "@/content/placeholder-images";
import { SectionHead } from "./SectionHead";

/**
 * „Какво търсите?“ — шестте раздела (в макета бяха 5). Карта 4:5, радиус 18, снимката се увеличава при посочване,
 * кръглата стрелка става бордо. 2 колони на телефон, 3 на таблет и лаптоп, 6 на голям екран.
 */
/** `onPage` — на /produkti: без заглавие (то е h1 на страницата) и без „Всички продукти“ */
export function SectionsGrid({ onPage = false }: { onPage?: boolean }) {
  return (
    <section data-reveal={onPage ? undefined : true} className={`wrap ${onPage ? "mt-10" : "mt-section-first"}`}>
      {!onPage && <SectionHead title={sectionsBlock.title} link={sectionsBlock.all} />}
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 xl:grid-cols-6">
        {sections.map((s) => (
          <Link key={s.id} href={s.href} className="zoom flex flex-col gap-4">
            <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-wine-soft">
              {s.image ? (
                <Image src={s.image.src} alt={s.image.alt} fill sizes="(min-width: 1280px) 16vw, (min-width: 768px) 30vw, 45vw" className="im object-cover" />
              ) : (
                <ProTile />
              )}
              {/* В макета стрелката е до името; при шест раздела няма място, затова е в ъгъла на снимката. */}
              <span className="arr arr-glass absolute bottom-3 right-3">
                <ArrowIcon />
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-tile">{s.label}</p>
              <p className="text-small text-fg-secondary">{s.tagline}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/**
 * „За професионалисти“ няма снимка в макета. Вместо празна рамка: три мостри от дъските на светло бордо —
 * архитекти и дизайнери получават мостри (страница „Услуги“). Временно, до истинска снимка.
 */
function ProTile() {
  const sw = placeholderImages.swatches;
  return (
    <div aria-hidden="true" className="im absolute inset-0 flex items-center justify-center">
      <div className="flex -space-x-4">
        {[sw[0], sw[3], sw[6]].map((s) => (
          <span key={s.src} className="relative size-14 overflow-hidden rounded-pill ring-4 ring-wine-soft md:size-20 xl:size-14">
            <Image src={s.src} alt="" fill sizes="80px" className="object-cover" />
          </span>
        ))}
      </div>
    </div>
  );
}
