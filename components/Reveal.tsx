"use client";

/**
 * Плавно появяване на секциите при скрол (заданието, Фаза 1). Секциите с [data-reveal] са скрити само докато
 * <html> има .reveal-on (слага се от скрипта в app/layout.tsx, не и при намалено движение). Всяка секция
 * се показва веднъж, когато влезе в екрана.
 */
import { useEffect } from "react";

export function Reveal() {
  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("reveal-on")) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-revealed])"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.setAttribute("data-revealed", ""));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // В екрана или вече подминато отгоре (напр. при отваряне на /#shourum) → показва се.
          if (e.isIntersecting || e.boundingClientRect.bottom < 0) {
            e.target.setAttribute("data-revealed", "");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
