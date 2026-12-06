"use client";

/**
 * Първият екран: една стая, в която при скрол се сменят подът, стената и вратата (DECISIONS 2026-12-06, ред 7).
 * Скролът е единственият часовник: JS пише само едно число (--p от 0 до 1), всичко друго е CSS.
 * Без движение (prefers-reduced-motion) или без JS: стои първият кадър с текста, стъпките са списък отдолу.
 */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowIcon } from "@/components/icons";

export interface HeroStep {
  kind: string;
  name: string;
  price: string | null;
  href: string;
  image: string;
}

interface Props {
  label: string;
  title: readonly string[];
  lead: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  scrollHint: string;
  base: { image: string; alt: string };
  steps: HeroStep[];
  end: { title: readonly string[]; text: string; action: { label: string; href: string } };
  address: string;
  hours: string;
}

export function FrontHero({ label, title, lead, primary, secondary, scrollHint, base, steps, end, address, hours }: Props) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0;
    let active = false;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      el.style.setProperty("--p", p.toFixed(4));
      el.toggleAttribute("data-mid", p > 0.12);
      el.toggleAttribute("data-end", p > 0.86);
    };
    const onScroll = () => { if (active && !frame) frame = requestAnimationFrame(update); };
    const io = new IntersectionObserver(([e]) => { active = e.isIntersecting; if (active) update(); });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Скролът се дели на: увод, по един дял за всяка стъпка, край.
  const n = steps.length;
  const parts = n + 1.7;
  const seg = 1 / parts;

  return (
    <section ref={root} className="fh" style={{ "--parts": parts } as React.CSSProperties} aria-labelledby="home-title">
      <div className="fh-pin">
        <div className="fh-stage" aria-hidden="true">
          <Image src={base.image} alt="" fill priority sizes="100vw" quality={72} className="fh-frame" />
          {steps.slice(1).map((s, i) => (
            <div key={s.image} className="fh-layer" style={{ "--a": ((i + 1.6) * seg).toFixed(4), "--k": (1 / (seg * 0.5)).toFixed(3) } as React.CSSProperties}>
              <Image src={s.image} alt="" fill sizes="100vw" quality={72} loading="lazy" className="fh-frame" />
            </div>
          ))}
        </div>
        <div className="fh-shade" aria-hidden="true" />

        <div className="fh-intro" style={{ "--b": (seg * 0.75).toFixed(4), "--k": (1 / (seg * 0.5)).toFixed(3) } as React.CSSProperties}>
          <p className="fh-label">{label}</p>
          <h1 id="home-title" className="fh-title">
            {title.map((line, i) => <span key={line} className="fh-line" style={{ "--i": i } as React.CSSProperties}><span>{line}</span></span>)}
          </h1>
          <p className="fh-lead">{lead}</p>
          <div className="fh-actions">
            <Link prefetch={false} href={primary.href} className="fx-btn fx-btn-light">{primary.label} <ArrowIcon /></Link>
            <Link prefetch={false} href={secondary.href} className="fx-btn fx-btn-glass">{secondary.label} <ArrowIcon /></Link>
          </div>
        </div>

        <ol className="fh-steps">
          {steps.map((s, i) => (
            <li key={s.href + s.image} className="fh-step" style={{ "--a": ((i === 0 ? 0.9 : i + 0.85) * seg).toFixed(4), "--b": ((i + 1.6) * seg).toFixed(4), "--k": (1 / (seg * 0.22)).toFixed(3) } as React.CSSProperties}>
              <Link prefetch={false} href={s.href} className="fh-chip">
                <span className="fh-chip-kind">{s.kind}</span>
                <span className="fh-chip-name">{s.name}</span>
                {s.price && <span className="fh-chip-price">{s.price}</span>}
                <ArrowIcon />
              </Link>
            </li>
          ))}
        </ol>

        <div className="fh-end" style={{ "--a": ((n + 0.7) * seg).toFixed(4), "--k": (1 / (seg * 0.4)).toFixed(3) } as React.CSSProperties}>
          <p className="fh-end-title">{end.title.map((line) => <span key={line}>{line}</span>)}</p>
          <p className="fh-end-text">{end.text}</p>
          <div className="fh-actions">
            <Link prefetch={false} href={end.action.href} className="fx-btn fx-btn-light">{end.action.label} <ArrowIcon /></Link>
            <span className="fh-end-meta">{address} · {hours}</span>
          </div>
        </div>

        <div className="fh-rail" aria-hidden="true">
          {Array.from({ length: n + 2 }, (_, i) => <span key={i} style={{ "--a": (i * seg * (parts / (n + 2))).toFixed(4), "--k": n + 2 } as React.CSSProperties} />)}
        </div>
        <p className="fh-hint" aria-hidden="true"><span className="fh-mouse" />{scrollHint}</p>
      </div>
    </section>
  );
}
