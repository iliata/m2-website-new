"use client";

/**
 * Концепция А: стаята се сглобява. Макет от истински материали: дъските падат една по една,
 * панелите на стената се спускат, вратата се затваря. Всичко е CSS 3D, скролът дава само едно число.
 */
import Link from "next/link";
import { useRef } from "react";
import { ArrowIcon } from "@/components/icons";
import { HeroText, useProgress, type ConceptCopy } from "./shared";

export interface PartTag { kind: string; name: string; price: string | null; href: string }

/** Дължините на дъските във всеки ред (части от ширината на пода) */
const ROW_CUTS = [[0.42, 0.58], [0.66, 0.34], [0.3, 0.7], [0.55, 0.45], [0.38, 0.62], [0.7, 0.3], [0.48, 0.52], [0.34, 0.66], [0.6, 0.4]];
const TOTAL = ROW_CUTS.flat().length;
const PANELS = 11;
const TAG_AT = [0.05, 0.5, 0.8];

export function HeroA({ copy, hint, parts }: { copy: ConceptCopy; hint: string; parts: PartTag[] }) {
  const root = useRef<HTMLElement>(null);
  useProgress(root);
  return (
    <section ref={root} className="hc hc-a" aria-labelledby="home-title">
      <div className="hc-pin">
        <div className="wrap hc-split">
          <HeroText copy={copy} />
          <div className="ha-side">
            <div className="ha-stage" aria-hidden="true">
              <div className="ha-room">
                <div className="ha-shadow" />
                <div className="ha-base" />
                <div className="ha-floor">
                  {ROW_CUTS.map((cuts, r) => (
                    <div key={r} className="ha-row">
                      {cuts.map((w, k) => {
                        const i = r * 2 + k;
                        return <span key={k} className="ha-plank" style={{ "--w": w, "--a": ((i / TOTAL) * 0.46).toFixed(3), "--img": `url(/img/concepts/plank-${i % 4}.webp)`, "--flip": (r + k) % 2 ? -1 : 1 } as React.CSSProperties} />;
                      })}
                    </div>
                  ))}
                </div>
                <div className="ha-wall ha-wall-left"><span className="ha-window" /></div>
                <div className="ha-wall ha-wall-back">
                  {Array.from({ length: PANELS }, (_, i) => <span key={i} className="ha-panel" style={{ "--a": (0.48 + (i / PANELS) * 0.26).toFixed(3), "--o": i % 3 } as React.CSSProperties} />)}
                  <span className="ha-door"><span className="ha-leaf" /></span>
                </div>
              </div>
            </div>
            <ol className="ha-tags">
              {parts.map((p, i) => (
                <li key={p.href} style={{ "--a": TAG_AT[i] ?? 0 } as React.CSSProperties}>
                  <Link prefetch={false} href={p.href}>
                    <span className="ha-tag-kind">{p.kind}</span>
                    <span className="ha-tag-name">{p.name}</span>
                    {p.price && <span className="ha-tag-price">{p.price}</span>}
                    <ArrowIcon />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <p className="hc-hint" aria-hidden="true"><span className="hc-mouse" />{hint}</p>
      </div>
    </section>
  );
}
