"use client";

/**
 * Плавно появяване на секциите при скрол (заданието, Фаза 1). Секциите с [data-reveal] са скрити само докато
 * <html> има .reveal-on (слага се от скрипта в app/layout.tsx, не и при намалено движение). Всяка секция
 * се показва веднъж, когато влезе в екрана.
 *
 * Никоя секция не бива да остане невидима (преглед, К2):
 * - при всяка смяна на страницата (usePathname) секциите се търсят наново — Reveal живее в layout-а и не се
 *   монтира повторно при връщане към началната страница;
 * - нови секции, дошли по-късно (стрийминг), се хващат с MutationObserver;
 * - при бърз скрол IntersectionObserver може да прескочи секция — затова при всеки скрол всичко, което е
 *   в екрана или вече над него, се показва.
 */
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const SELECTOR = "[data-reveal]:not([data-revealed])";

function show(el: Element) {
  el.setAttribute("data-revealed", "");
}

/** В екрана или вече подминато отгоре */
function reached(el: Element) {
  return el.getBoundingClientRect().top < window.innerHeight * 0.96;
}

export function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("reveal-on")) return;
    const pending = () => Array.from(document.querySelectorAll(SELECTOR));

    if (!("IntersectionObserver" in window)) {
      pending().forEach(show);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting || e.boundingClientRect.bottom < 0) {
            show(e.target);
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 },
    );

    const watched = new WeakSet<Element>();
    const scan = () => {
      for (const el of pending()) {
        if (reached(el)) {
          show(el);
          io.unobserve(el);
        } else if (!watched.has(el)) {
          watched.add(el);
          io.observe(el);
        }
      }
    };

    // Проверяват се само още скритите секции (няколко), затова е евтино и при всяко събитие.
    // Без requestAnimationFrame: в скрит или забавен раздел на браузъра кадрите идват рядко.
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", scan, { passive: true });
    window.addEventListener("resize", scan);
    return () => {
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("scroll", scan);
      window.removeEventListener("resize", scan);
    };
  }, [pathname]);

  return null;
}
