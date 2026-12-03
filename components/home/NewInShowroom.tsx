import Image from "next/image";
import Link from "next/link";
import { demoNewProducts } from "@/content/demo";
import { newBlock } from "@/content/home";
import { SectionHead } from "./SectionHead";

/**
 * „Ново в шоурума“. Засега ДЕМО карти (content/demo.ts) с етикет „Демо“ и без цени:
 * истинските продукти, „ново“ и цените идват с каталога (Фаза 2–3).
 */
export function NewInShowroom() {
  return (
    <section data-reveal className="wrap mt-section">
      <SectionHead title={newBlock.title} link={newBlock.all} note={newBlock.demoNote} />
      <div className="grid-products gap-x-6 gap-y-10 max-sm:grid-cols-2 max-sm:gap-x-4">
        {demoNewProducts.map((p) => (
          <Link key={p.id} href={newBlock.all.href} className="zoom flex flex-col gap-3.5">
            <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
              <Image src={p.image.src} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="im object-cover" />
              <span className="tag">Демо</span>
            </div>
            <div>
              <p className="text-card font-medium">{p.name}</p>
              <p className="text-small text-fg-secondary">{p.meta}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
