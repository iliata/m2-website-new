"use client";

/**
 * „Влезте в стаята“ — засега снимката на къщата с точките (3D идва във Фаза 5).
 * Точката на избраното помещение е бордо; точките пулсират. На телефон надписите се скриват (както в макета под 700 px),
 * а името на избраното помещение е в панела отдолу.
 */
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowIcon, CheckIcon } from "@/components/icons";
import { roomsBlock } from "@/content/home";
import { placeholderImages } from "@/content/placeholder-images";
import { defaultRoom, roomProductsHref, rooms, type RoomId } from "@/content/rooms";

export function RoomsHouse() {
  const [selected, setSelected] = useState<RoomId>(defaultRoom);
  const room = rooms.find((r) => r.id === selected) ?? rooms[0];
  const house = placeholderImages.dollhouse;

  return (
    <section id="pomeshtenia" data-reveal className="wrap mt-section scroll-mt-8">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h2 className="h2">
          {roomsBlock.title[0]}
          <br />
          {roomsBlock.title[1]}
        </h2>
        <p className="max-w-measure-sm text-fg-secondary">{roomsBlock.text}</p>
      </div>

      <div className="relative overflow-hidden rounded-hero bg-house-bg">
        <Image src={house.src} alt={house.alt} width={house.width} height={house.height} sizes="(min-width: 1352px) 1264px, 100vw" className="block h-auto w-full" />
        {rooms.map((r) => {
          const on = r.id === selected;
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={on}
              aria-label={r.label}
              onClick={() => setSelected(r.id)}
              style={{ left: r.pin.x, top: r.pin.y }}
              className={`pin absolute inline-flex min-h-control min-w-control -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-2 rounded-pill border-0 pl-3 pr-3.5 text-small font-medium transition-colors duration-(--m2-fast) max-sm:px-0 ${
                on ? "sm:bg-wine sm:text-on-dark" : "sm:bg-surface sm:text-fg sm:hover:bg-wine-soft"
              }`}
            >
              <span aria-hidden="true" className={`pin-dot ${on ? "bg-on-dark" : "bg-wine"}`} />
              <span aria-hidden="true" className="max-sm:hidden">
                {r.label}
              </span>
            </button>
          );
        })}
      </div>

      <div aria-live="polite" className="mt-5 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-card bg-surface px-7 py-6 max-sm:px-5">
        <div>
          <p className="lbl">{roomsBlock.selected}</p>
          <p className="text-panel">{room.label}</p>
        </div>
        <ul className="flex flex-wrap gap-2">
          {room.suits.map((s) => (
            <li key={s} className="inline-flex min-h-10 items-center gap-2 rounded-pill bg-bg px-4 text-chip">
              <span className="text-wine">
                <CheckIcon />
              </span>
              {s}
            </li>
          ))}
        </ul>
        <Link href={roomProductsHref(room.id)} className="btn btn-o max-sm:w-full">
          {roomsBlock.cta} <ArrowIcon />
        </Link>
      </div>
    </section>
  );
}
