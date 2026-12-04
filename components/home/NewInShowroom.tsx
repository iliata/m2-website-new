import Image from "next/image";
import Link from "next/link";
import { catalogText } from "@/content/catalog";
import { newBlock } from "@/content/home";
import { SectionHead } from "./SectionHead";

export interface ShowcaseItem {
  id: string;
  name: string;
  /** „Ламинат“ */
  kind: string | null;
  price: string | null;
  image?: string;
  href: string;
}

/**
 * Блокът „Ново в шоурума“ от макета. В данните няма „ново“, затова показва истинските промоции от каталога
 * (преглед В5): снимка, име, вид и цена; картата води до серията.
 */
export function NewInShowroom({ items }: { items: ShowcaseItem[] }) {
  return (
    <section data-reveal className="wrap mt-section">
      <SectionHead title={newBlock.title} link={newBlock.all} />
      <div className="grid-products gap-x-6 gap-y-10 max-sm:grid-cols-2 max-sm:gap-x-4">
        {items.map((p) => (
          <Link key={p.id} href={p.href} className="zoom flex flex-col gap-3.5">
            <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
              {p.image && <Image src={p.image} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="im object-cover" />}
              <span className="tag bg-wine">{catalogText.tags.promo}</span>
            </div>
            <div>
              <p className="text-card font-medium">{p.name}</p>
              <p className="text-small text-fg-secondary">{[p.kind, p.price].filter(Boolean).join(" · ")}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
