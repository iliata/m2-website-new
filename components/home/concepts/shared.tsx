"use client";

/** Общото за трите концепции на първия екран: числото на скрола и текстовият блок. */
import Link from "next/link";
import { useEffect, type RefObject } from "react";
import { ArrowIcon } from "@/components/icons";

/** Пише --p (0…1) върху секцията: колко от закачения ѝ път е превъртян. */
export function useProgress(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    let active = true;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      el.style.setProperty("--p", p.toFixed(4));
      el.toggleAttribute("data-moved", p > 0.04);
      el.toggleAttribute("data-done", p > 0.92);
    };
    const onScroll = () => { if (active && !frame) frame = requestAnimationFrame(update); };
    const io = new IntersectionObserver(([e]) => { active = e.isIntersecting; if (active) update(); });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [ref]);
}

export interface ConceptCat { id: string; label: string; href: string; count: string; photo: { src: string; alt: string } }
export interface ConceptCopy {
  label: string;
  title: readonly string[];
  lead: string;
  primary: { label: string; short: string; href: string };
  secondary: { label: string; short: string; href: string };
  tryLink: { label: string; href: string };
  catsLabel: string;
  cats: ConceptCat[];
}

/** Заглавие, изречение, два бутона и разделите: всичко, което трябва да се вижда веднага. */
export function HeroText({ copy, chips = true }: { copy: ConceptCopy; chips?: boolean }) {
  return (
    <div className="hc-text">
      <p className="hc-label"><span className="hc-pulse" aria-hidden="true" />{copy.label}</p>
      <h1 id="home-title" className="hc-title">
        {copy.title.map((line, i) => <span key={line} className="hc-line" style={{ "--i": i } as React.CSSProperties}><span>{line}</span></span>)}
      </h1>
      <p className="hc-lead">{copy.lead}</p>
      <div className="hc-actions">
        <Link prefetch={false} href={copy.primary.href} className="fx-btn fx-btn-wine"><span className="hc-long">{copy.primary.label}</span><span className="hc-short">{copy.primary.short}</span> <ArrowIcon /></Link>
        <Link prefetch={false} href={copy.secondary.href} className="fx-btn hc-btn-line"><span className="hc-long">{copy.secondary.label}</span><span className="hc-short">{copy.secondary.short}</span> <ArrowIcon /></Link>
        <Link prefetch={false} href={copy.tryLink.href} className="fx-link hc-try">{copy.tryLink.label} <ArrowIcon /></Link>
      </div>
      {chips && (
        <nav className="hc-cats" aria-label={copy.catsLabel}>
          {copy.cats.map((c, i) => (
            <Link key={c.id} prefetch={false} href={c.href} className="hc-cat" style={{ "--i": i } as React.CSSProperties}>
              {c.label}<small>{c.count}</small>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
