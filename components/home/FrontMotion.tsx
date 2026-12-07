"use client";

/** Малките движения на началната: появяване при скрол и смяната на пода в блока за визуализатора. */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowIcon } from "@/components/icons";

/**
 * Един наблюдател за всички елементи с [data-rv]: когато влязат в екрана, получават data-in и CSS ги показва.
 * Без JS елементите се виждат (CSS ги скрива само под html.rv-on).
 */
export function RevealRoot() {
  useEffect(() => {
    const html = document.documentElement;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    html.classList.add("rv-on");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.setAttribute("data-in", "");
        io.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    const watch = () => document.querySelectorAll("[data-rv]:not([data-in])").forEach((el) => io.observe(el));
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); html.classList.remove("rv-on"); };
  }, []);
  return null;
}

export interface TryFloor {
  id: string;
  name: string;
  price: string | null;
  href: string;
  room: string;
  /** какво се вижда на снимката на стаята */
  alt: string;
  swatch: string | null;
}

/** Истински подове в снимки на производителите: натискате мостра, снимката със същия под се открива отляво надясно. */
export function TryFloors({ floors, hint }: { floors: TryFloor[]; hint: string }) {
  const [current, setCurrent] = useState(0);
  const [previous, setPrevious] = useState(0);
  const pick = (i: number) => { if (i !== current) { setPrevious(current); setCurrent(i); } };
  const floor = floors[current];
  if (!floor) return null;
  return (
    <div className="ft-demo">
      <div className="ft-room">
        <Image src={floors[previous].room} alt="" fill sizes="(max-width: 900px) 100vw, 58vw" quality={65} />
        <Image key={floor.id} src={floor.room} alt={floor.alt} fill sizes="(max-width: 900px) 100vw, 58vw" quality={65} className="ft-lay" />
        <Link prefetch={false} href={floor.href} className="ft-tag">
          <span>{floor.name}</span>
          {floor.price && <strong>{floor.price}</strong>}
          <ArrowIcon />
        </Link>
      </div>
      <div className="ft-swatches" role="group" aria-label={hint}>
        {floors.map((f, i) => (
          <button key={f.id} type="button" className="ft-swatch" aria-pressed={i === current} aria-label={f.name} onClick={() => pick(i)}>
            {f.swatch && <Image src={f.swatch} alt="" fill sizes="72px" quality={60} />}
          </button>
        ))}
        <p className="ft-hint">{hint}</p>
      </div>
    </div>
  );
}
