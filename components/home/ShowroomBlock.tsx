import Image from "next/image";
import Link from "next/link";
import { PinIcon } from "@/components/icons";
import { sections } from "@/config/sections";
import { showroomBlock } from "@/content/home";
import { placeholderImages } from "@/content/placeholder-images";
import { actions, hoursShort, site } from "@/content/site";

/** Бордо блокът за шоурума: адрес, работно време и телефон са истинските (content/site.ts). */
export function ShowroomBlock() {
  const wall = sections.find((s) => s.id === "walls")?.image ?? placeholderImages.planks[0];
  return (
    <section id="shourum" data-reveal className="wrap mt-section scroll-mt-8">
      <div className="on-dark flex flex-wrap overflow-hidden rounded-hero bg-wine text-on-dark">
        <div className="flex flex-[1.2_1_var(--m2-basis-380)] flex-col justify-center gap-5.5 p-wine max-sm:basis-full">
          <p className="lbl text-on-wine-label">{showroomBlock.label}</p>
          <h2 className="h2">{showroomBlock.title}</h2>
          <p className="max-w-measure-lg text-on-wine-text">{showroomBlock.text}</p>
          <div className="mt-2 flex flex-wrap gap-3 max-sm:flex-col">
            <Link href={actions.showroom.href} className="btn btn-w">
              {actions.showroom.label}
            </Link>
            <Link href={actions.inquiry.href} className="btn btn-g">
              {actions.inquiry.label}
            </Link>
          </div>
          <div className="mt-3.5 flex items-start gap-2.5 text-on-wine-text">
            <PinIcon className="mt-0.5 size-icon flex-none" />
            {/* Всяка част е цяла: редът се пренася само между адреса, часовете и телефона. */}
            <p className="flex flex-wrap gap-x-2">
              <a href={site.showroom.mapUrl} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap underline-offset-4 hover:underline">
                {site.showroom.city}, {site.showroom.address}
              </a>
              <span aria-hidden="true" className="max-sm:hidden">·</span>
              <span className="whitespace-nowrap max-sm:basis-full">{hoursShort}</span>
              <span aria-hidden="true" className="max-sm:hidden">·</span>
              <a href={site.phone.href} className="whitespace-nowrap underline-offset-4 hover:underline">
                {site.phone.display}
              </a>
            </p>
          </div>
        </div>
        <div className="relative min-h-wine-photo flex-[1_1_var(--m2-basis-320)] max-sm:basis-full">
          <Image src={wall.src} alt="Стена с дъбови ламели" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
        </div>
      </div>
    </section>
  );
}
