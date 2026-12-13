"use client";

/**
 * Лентата долу на телефон (преглед К4): „Към шоурума“ (водещо) и „Обадете се“. Видима е само до 700 px (CSS).
 *
 * Не закрива:
 * - долната част на сайта — тя се отдръпва с височината на лентата (.m-bar-space);
 * - формите — лентата се скрива, докато се пише в поле или формата за запитване е на екрана ([data-bar-hide]);
 * - бутоните на визуализатора — там лентата я няма.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { mobileBar } from "@/content/navigation";
import { PhoneIcon, PinIcon } from "./icons";

const FIELD = "input, textarea, select";
// конфигураторът на врати има своя лента с цената и „Напред“
const NO_BAR = ["/vizualizator", "/admin", "/konfigurator-vrati"];

/** `phoneHref` идва от обекта в панела (lib/content, `mainPhone`), не от `content/site.ts` */
export function MobileBar({ phoneHref }: { phoneHref: string }) {
  const pathname = usePathname();
  const [typing, setTyping] = useState(false);
  const [formOnScreen, setFormOnScreen] = useState(false);
  const off = NO_BAR.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (off) return;
    const onFocus = (e: FocusEvent) => setTyping(e.target instanceof Element && e.target.matches(FIELD));
    const onBlur = () => setTyping(false);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);

    // формите за запитване: докато се виждат, лентата е скрита
    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      setFormOnScreen(visible.size > 0);
    });
    let observed = new Set<Element>();
    const watch = () => {
      const current = new Set(document.querySelectorAll("[data-bar-hide]"));
      let removedVisible = false;
      for (const el of observed) {
        if (current.has(el)) continue;
        io.unobserve(el);
        if (visible.delete(el)) removedVisible = true;
      }
      for (const el of current) if (!observed.has(el)) io.observe(el);
      observed = current;
      if (removedVisible) setFormOnScreen(visible.size > 0);
    };
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      io.disconnect();
      mo.disconnect();
      setFormOnScreen(false);
    };
  }, [off, pathname]);

  if (off) return null;
  const hidden = typing || formOnScreen;
  return (
    <nav aria-label={mobileBar.label} className="m-bar" data-hidden={hidden ? "" : undefined} inert={hidden}>
      <Link prefetch={false} href={mobileBar.showroom.href} className="btn btn-p">
        <PinIcon /> {mobileBar.showroom.label}
      </Link>
      <a href={phoneHref} className="btn btn-o">
        <PhoneIcon /> {mobileBar.phone.label}
      </a>
    </nav>
  );
}
