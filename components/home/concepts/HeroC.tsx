"use client";

/**
 * Концепция В: ветрило от мостри, както в шоурума. Истински снимки на дъски, закачени на един нит.
 * Ветрилото се отваря само; мострата се избира с посочване или докосване; при скрол се подрежда в редица.
 */
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowIcon } from "@/components/icons";
import { HeroText, useProgress, type ConceptCopy } from "./shared";

export interface FanStrip { id: string; name: string; price: string | null; href: string; image: string }

export function HeroC({ copy, hint, fanLabel, strips, start }: { copy: ConceptCopy; hint: string; fanLabel: string; strips: FanStrip[]; start: number }) {
  const root = useRef<HTMLElement>(null);
  useProgress(root);
  const [active, setActive] = useState(Math.min(start, strips.length - 1));
  const mid = (strips.length - 1) / 2;
  const current = strips[active];
  return (
    <section ref={root} className="hc hc-c" aria-labelledby="home-title">
      <div className="hc-pin">
        <div className="wrap hc-split">
          <HeroText copy={copy} />
          <div className="hf-side">
            <div className="hf-stage">
              <div className="hf-fan" role="group" aria-label={fanLabel}>
                {strips.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    className="hf-strip"
                    aria-pressed={i === active}
                    aria-label={s.name}
                    style={{ "--d": i - mid, "--i": i, "--img": `url(${s.image})` } as React.CSSProperties}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onClick={() => setActive(i)}
                  />
                ))}
                <span className="hf-rivet" aria-hidden="true" />
              </div>
            </div>
            {current && (
              <Link prefetch={false} href={current.href} className="hf-chip" key={current.id}>
                <span className="hf-chip-swatch" style={{ "--img": `url(${current.image})` } as React.CSSProperties} aria-hidden="true" />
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
