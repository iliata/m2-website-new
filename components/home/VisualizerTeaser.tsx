"use client";

/**
 * Визуализаторът на началната страница: една примерна стая с пет пода. Смяната е мигновена, както в макета.
 * Стаята е 3D визуализация от макета; до всеки под е истинската серия, най-близка по цвят (преглед В5).
 */
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { UploadIcon } from "@/components/icons";
import { visualizerBlock } from "@/content/home";

type Img = { src: string; alt: string };
export interface TeaserFloor {
  id: string;
  name: string;
  href: string;
  swatch: Img;
  room: Img;
}

export function VisualizerTeaser({ floors }: { floors: TeaserFloor[] }) {
  const [floorId, setFloorId] = useState(floors[0].id);
  const floor = floors.find((f) => f.id === floorId) ?? floors[0];

  return (
    <section id="vizualizator" data-reveal className="wrap mt-section flex scroll-mt-8 flex-wrap items-center gap-x-18 gap-y-10">
      <div className="flex flex-[1_1_var(--m2-basis-340)] flex-col gap-5.5">
        <p className="lbl">{visualizerBlock.label}</p>
        <h2 className="h2">{visualizerBlock.title}</h2>
        <p className="max-w-measure-md text-fg-secondary">{visualizerBlock.text}</p>
        <div className="mt-1.5 flex flex-col gap-3">
          <p id="vz-floor">
            {visualizerBlock.onFloor}{" "}
            <Link href={floor.href} className="font-medium underline decoration-line underline-offset-4 transition-colors duration-(--m2-fast) hover:text-wine">
              {floor.name}
            </Link>
          </p>
          <div role="group" aria-labelledby="vz-floor" className="flex flex-wrap gap-3.5">
            {floors.map((f) => (
              <button key={f.id} type="button" className="sw relative" aria-label={f.name} aria-pressed={f.id === floorId} onClick={() => setFloorId(f.id)}>
                <Image src={f.swatch.src} alt="" fill sizes="48px" className="object-cover" />
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-3">
          <Link href={visualizerBlock.upload.href} className="btn btn-p max-sm:w-full">
            <UploadIcon /> {visualizerBlock.upload.label}
          </Link>
        </div>
      </div>

      <div className="relative flex-[1.5_1_var(--m2-basis-480)] max-sm:basis-full">
        <div className="relative aspect-[3/2] overflow-hidden rounded-hero">
          {floors.map((f) => (
            <Image
              key={f.id}
              src={f.room.src}
              alt={f.id === floorId ? f.room.alt : ""}
              fill
              sizes="(min-width: 1024px) 58vw, 100vw"
              className={`object-cover ${f.id === floorId ? "opacity-100" : "opacity-0"}`}
            />
          ))}
        </div>
        <span className="absolute bottom-4.5 left-4.5 rounded-pill bg-glass px-3.5 py-2 text-small">
          {visualizerBlock.sample}
        </span>
      </div>
    </section>
  );
}
