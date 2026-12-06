"use client";

/**
 * Концепция Б: материалите се разгръщат. Пет снимки на производителите лежат като тесте;
 * при скрол се разтварят в петте раздела с броя продукти във всеки.
 */
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { ArrowIcon } from "@/components/icons";
import { HeroText, useProgress, type ConceptCopy } from "./shared";

export function HeroB({ copy, hint, products }: { copy: ConceptCopy; hint: string; products: string }) {
  const root = useRef<HTMLElement>(null);
  useProgress(root);
  return (
    <section ref={root} className="hc hc-b" aria-labelledby="home-title">
      <div className="hc-pin">
        <div className="wrap hb-top"><HeroText copy={copy} chips={false} /></div>
        <nav className="hb-deck" aria-label={copy.catsLabel}>
          {copy.cats.map((c, i) => (
            <Link key={c.id} prefetch={false} href={c.href} className="hb-card" style={{ "--i": i, "--d": i - 2 } as React.CSSProperties}>
              <span className="hb-photo"><Image src={c.photo.src} alt={c.photo.alt} fill sizes="(max-width: 760px) 58vw, 19vw" quality={72} priority={i === 2} /></span>
              <span className="hb-copy">
                <span className="hb-name">{c.label}</span>
                <span className="hb-count">{c.count} {products}</span>
                <span className="hb-go" aria-hidden="true"><ArrowIcon /></span>
              </span>
            </Link>
          ))}
        </nav>
        <p className="hc-hint" aria-hidden="true"><span className="hc-mouse" />{hint}</p>
      </div>
    </section>
  );
}
