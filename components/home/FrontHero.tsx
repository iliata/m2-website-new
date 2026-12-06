"use client";

/**
 * Първият екран (DECISIONS.md, 2026-12-06, редове 21–22): текстът, двата бутона и разделите се виждат веднага;
 * до тях е ветрило от истински мостри от различни раздели, както в шоурума.
 * - Ветрилото се отваря само и сменя избраната мостра, докато посетителят не я посочи сам.
 * - При скрол се подрежда в редица; под нея идват снимките на разделите.
 * JS пише само --p (0…1) върху секцията, останалото е CSS (styles/front.css).
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowIcon } from "@/components/icons";

export interface HeroCat { id: string; label: string; href: string; count: string }
export interface FanStrip { id: string; kind: string; name: string; price: string | null; href: string; image: string }

interface Props {
  label: string;
  title: readonly string[];
  lead: string;
  primary: { label: string; short: string; href: string };
  secondary: { label: string; short: string; href: string };
  tryLink: { label: string; href: string };
  catsLabel: string;
  cats: HeroCat[];
  hint: string;
  fanLabel: string;
  strips: FanStrip[];
  start: number;
  /** Готовата снимка на ветрилото за телефон (scripts/hero-fan-shot.mjs) */
  shot: { src: string; width: number; height: number };
}

/** Прозрачна точка: на компютър снимката на ветрилото не се тегли изобщо. */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
/** Най-късно тогава живото ветрило сменя снимката (преди първата автоматична смяна на мострата). */
const LIVE_AFTER_MS = 5000;

const CYCLE_MS = 2600;
const CYCLE_START_MS = 6000;

export function FrontHero({ label, title, lead, primary, secondary, tryLink, catsLabel, cats, hint, fanLabel, strips, start, shot }: Props) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(Math.min(start, strips.length - 1));
  const [touched, setTouched] = useState(false);

  // Скролът: колко от закачения път е превъртян.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0;
    let visible = true;
    // На телефон първо се вижда готова снимка на ветрилото; живото я сменя при първото докосване или скрол,
    // иначе няколко секунди след зареждането. Двете са еднакви, затова смяната не се вижда.
    const goLive = () => el.setAttribute("data-live", "");
    const pin = el.querySelector<HTMLElement>(".hc-pin");
    const update = () => {
      frame = 0;
      if (window.scrollY > 2) goLive();
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      // Нисък телефон: първият екран не е закачен (styles/front.css) и ветрилото се подрежда в първите 40% от скрола.
      const pinned = pin ? getComputedStyle(pin).position === "sticky" : true;
      const p = pinned && span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.4)));
      el.style.setProperty("--p", p.toFixed(4));
      el.toggleAttribute("data-moved", p > 0.04);
    };
    const onScroll = () => { if (visible && !frame) frame = requestAnimationFrame(update); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) update(); });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    const wide = matchMedia("(min-width: 901px)").matches;
    if (wide) goLive();
    const timer = wide ? undefined : setTimeout(goLive, LIVE_AFTER_MS);
    el.addEventListener("pointerdown", goLive, { once: true, passive: true });
    window.addEventListener("keydown", goLive, { once: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); window.removeEventListener("keydown", goLive); el.removeEventListener("pointerdown", goLive); if (timer) clearTimeout(timer); if (frame) cancelAnimationFrame(frame); };
  }, []);

  // Докато никой не е избрал мостра, ветрилото ги показва една по една: личи, че не са само подове.
  useEffect(() => {
    if (touched || strips.length < 2) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Първата смяна е чак след като страницата се е успокоила: не пречи на зареждането.
    let timer: ReturnType<typeof setInterval> | undefined;
    const wait = setTimeout(() => {
      timer = setInterval(() => {
        if (document.hidden || root.current?.hasAttribute("data-moved")) return;
        setActive((i) => (i + 1) % strips.length);
      }, CYCLE_MS);
    }, CYCLE_START_MS);
    return () => { clearTimeout(wait); if (timer) clearInterval(timer); };
  }, [touched, strips.length]);

  const pick = (i: number) => { setTouched(true); setActive(i); };
  const mid = (strips.length - 1) / 2;
  const current = strips[active];

  return (
    <section ref={root} className="hc" aria-labelledby="home-title">
      <div className="hc-pin">
        <div className="wrap hc-split">
          <div className="hc-text">
            <p className="hc-label"><span className="hc-pulse" aria-hidden="true" />{label}</p>
            <h1 id="home-title" className="hc-title">
              {title.map((line, i) => <span key={line} className="hc-line" style={{ "--i": i } as React.CSSProperties}><span>{line}</span></span>)}
            </h1>
            <p className="hc-lead">{lead}</p>
            <div className="hc-actions">
              <Link prefetch={false} href={primary.href} className="fx-btn fx-btn-wine"><span className="hc-long">{primary.label}</span><span className="hc-short">{primary.short}</span> <ArrowIcon /></Link>
              <Link prefetch={false} href={secondary.href} className="fx-btn hc-btn-line"><span className="hc-long">{secondary.label}</span><span className="hc-short">{secondary.short}</span> <ArrowIcon /></Link>
              <Link prefetch={false} href={tryLink.href} className="fx-link hc-try">{tryLink.label} <ArrowIcon /></Link>
            </div>
            <nav className="hc-cats" aria-label={catsLabel}>
              {cats.map((c, i) => (
                <Link key={c.id} prefetch={false} href={c.href} className="hc-cat" style={{ "--i": i } as React.CSSProperties}>{c.label}<small>{c.count}</small></Link>
              ))}
            </nav>
          </div>

          <div className="hf-side">
            <div className="hf-stage">
              <div className="hf-canvas">
              <picture className="hf-shot">
                <source media="(max-width: 900px)" srcSet={shot.src} />
                <img src={BLANK} alt="" width={shot.width} height={shot.height} decoding="async" fetchPriority="high" />
              </picture>
              <div className="hf-fan" role="group" aria-label={fanLabel}>
                {strips.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    className="hf-strip"
                    aria-pressed={i === active}
                    aria-label={`${s.kind}: ${s.name}`}
                    style={{ "--d": i - mid, "--i": i } as React.CSSProperties}
                    onPointerEnter={(e) => { if (e.pointerType === "mouse") pick(i); }}
                    onFocus={() => pick(i)}
                    onClick={() => pick(i)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- малки готови изрезки (150×780), без нужда от оптимизатора */}
                    <img src={s.image} alt="" width={150} height={780} decoding="async" />
                  </button>
                ))}
                <span className="hf-rivet" aria-hidden="true" />
              </div>
              </div>
            </div>
            {current && (
              <Link prefetch={false} href={current.href} className="hf-chip" key={current.id}>
                <span className="hf-chip-swatch" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={current.image} alt="" width={150} height={780} decoding="async" />
                </span>
                <span className="hf-chip-kind">{current.kind}</span>
                <span className="hf-chip-name">{current.name}</span>
                {current.price && <span className="hf-chip-price">{current.price}</span>}
                <ArrowIcon />
              </Link>
            )}
          </div>
        </div>
        <p className="hc-hint" aria-hidden="true"><span className="hc-mouse" />{hint}</p>
      </div>
    </section>
  );
}
