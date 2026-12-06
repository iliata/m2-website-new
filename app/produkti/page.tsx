import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { InteriorPage } from "@/components/retail/InteriorPage";
import { ArrowIcon, SearchIcon } from "@/components/icons";
import { sections } from "@/config/sections";

export const metadata: Metadata = {
  title: "Каталог | М2 Флорингс",
  description: "Разгледайте подове, врати, облицовки, плочки, санитария и материали за навън.",
  alternates: { canonical: "/produkti" },
};

export default function ProductsPage() {
  return <InteriorPage title="Каталог" eyebrow="М2 Флорингс">
    <div className="m2-products-tools">
      <form className="m2-inline-search" action="/tarsene" role="search">
        <input name="q" placeholder="Например: дървен под, бяла врата" aria-label="Търсене в каталога" required />
        <button aria-label="Търсете"><SearchIcon /></button>
      </form>
      <a href="#razdeli" className="btn btn-p">Изберете раздел за филтриране <ArrowIcon className="size-icon-sm" /></a>
      <Link prefetch={false} href="/pomoshtnik" className="m2-text-link">Намерете по стая <ArrowIcon /></Link>
    </div>
    <div id="razdeli" className="m2-catalog-doors">
      {sections.filter(({ id }) => id !== "pro").map((section) => <Link prefetch={false} key={section.id} className="m2-room" href={section.href}>
        <span className="m2-room-photo">{section.image && <Image src={section.image.src} alt="" fill sizes="(max-width: 700px) 50vw, 33vw" />}</span>
        <span className="m2-room-label">{section.label} <ArrowIcon /></span>
        <span className="m2-category-note">{section.tagline}</span>
      </Link>)}
    </div>
  </InteriorPage>;
}
