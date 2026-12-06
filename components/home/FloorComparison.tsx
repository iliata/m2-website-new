"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties, type PointerEvent } from "react";
import { ArrowIcon } from "@/components/icons";

const base = "/img/room-floors/room-1.webp";
const finishes = [
  { title: "Меден", photo: "/img/room-floors/room-3.webp", color: "#b7834e" },
  { title: "Сив", photo: "/img/room-floors/room-4.webp", color: "#aca69a" },
  { title: "Тъмен", photo: "/img/room-floors/room-5.webp", color: "#6d4432" },
];

export function FloorComparison() {
  const [selected, setSelected] = useState(2);
  const [split, setSplit] = useState(52);
  const finish = finishes[selected];

  function drag(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const progress = (event.clientX - bounds.left) / bounds.width;
    setSplit(Math.round(Math.min(1, Math.max(0, progress)) * 100));
  }

  return (
    <div className="home-comparison">
      <div className="home-comparison-copy">
        <p className="home-label">Визуализатор</p>
        <h2 id="compare-title">Една стая.<br /> <em>Различен под.</em></h2>
        <p>Плъзнете, за да сравните двата тона. После качете снимка на вашата стая и пробвайте материали от каталога.</p>
      </div>
      <figure className="home-comparison-figure">
        <div className="home-comparison-frame" style={{ "--split": `${split}%` } as CSSProperties}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) drag(event);
          }}
        >
          <Image src={base} alt="" fill sizes="(max-width: 760px) 100vw, 61vw" />
          <div className="home-comparison-layer">
            <Image src={finish.photo} alt="" fill sizes="(max-width: 760px) 100vw, 61vw" />
          </div>
          <div className="home-comparison-seam" aria-hidden="true" />
          <span className="home-comparison-label home-comparison-label-first" aria-hidden="true">Светъл</span>
          <span className="home-comparison-label home-comparison-label-second" aria-hidden="true">{finish.title}</span>
        </div>
        <figcaption className="home-comparison-controls">
          <label>
            <span>Сравнете двата тона</span>
            <input type="range" min="0" max="100" value={split} aria-valuetext={`${split}% светъл тон, ${100 - split}% ${finish.title.toLocaleLowerCase("bg")} тон`} onChange={(event) => setSplit(event.target.valueAsNumber)} />
          </label>
          <div className="home-finishes" role="group" aria-label="Тон за сравнение">
            {finishes.map((option, index) => (
              <button key={option.title} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
                <span aria-hidden="true" style={{ backgroundColor: option.color }} />{option.title}
              </button>
            ))}
          </div>
        </figcaption>
      </figure>
      <Link href="/vizualizator#snimka" className="home-button home-button-light home-comparison-cta">Пробвайте със своя снимка <ArrowIcon /></Link>
    </div>
  );
}
