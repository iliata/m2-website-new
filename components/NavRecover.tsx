"use client";
/**
 * Предпазна мрежа при неуспешен преход между страници (DECISIONS.md № 146). Ако данните за преход не стигнат цели,
 * React хвърля грешка и Next показва своята страница „This page couldn't load“. Вместо нея същият адрес се зарежда
 * веднъж като обикновена страница (готовият HTML). Случаят се записва в паметта на раздела (`m2:nav-fallback`) и в
 * конзолата, за да се брои при проверките; целта е нула. Ако и обикновеното зареждане не помогне, посетителят
 * вижда кратко съобщение с бутон, а не грешката на Next.
 */
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { loadErrorPage as t } from "@/content/pages";
import { actions } from "@/content/site";

const TRIED = "m2:nav-retry";
export const NAV_FALLBACK_LOG = "m2:nav-fallback";

export function NavRecover({ error }: { error: Error & { digest?: string } }) {
  // докато се реши дали да се зареди наново, не се показва нищо: иначе съобщението би мигнало
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const here = window.location.pathname + window.location.search;
    let tried = "";
    try {
      tried = sessionStorage.getItem(TRIED) ?? "";
      if (tried !== here) {
        sessionStorage.setItem(TRIED, here);
        const log = JSON.parse(sessionStorage.getItem(NAV_FALLBACK_LOG) ?? "[]") as string[];
        sessionStorage.setItem(NAV_FALLBACK_LOG, JSON.stringify([...log, here].slice(-50)));
      }
    } catch { /* без памет на раздела: показва се съобщението */
      tried = here;
    }
    if (tried !== here) {
      console.warn(`[m2] преходът към ${here} не успя (${error.digest ?? error.name}); страницата се зарежда наново`);
      window.location.reload();
      return;
    }
    const timer = window.setTimeout(() => setStuck(true), 0);
    return () => window.clearTimeout(timer);
  }, [error]);
  if (!stuck) return null;
  return (
    <main id="main" className="wrap pt-hero-top pb-section" data-load-error>
      <p className="text-fg-secondary">{t.label}</p>
      <h1 className="m2-content-title">{t.title.join(" ")}</h1>
      <p className="mt-4 max-w-measure-xl text-lead text-fg-secondary">{t.text}</p>
      <p className="mt-6 flex flex-wrap items-center gap-4">
        <button type="button" className="btn btn-o" onClick={() => window.location.reload()}>{t.retry}</button>
        <a className="m2-text-link" href={actions.phone.href}>{actions.phone.label}</a>
        <a className="m2-text-link" href={t.home.href}>{t.home.label}</a>
      </p>
    </main>
  );
}

/** След успешно показана страница адресът пак може да бъде опитан веднъж при следваща грешка (app/layout.tsx) */
export function NavRetryReset() {
  const pathname = usePathname();
  useEffect(() => {
    try {
      sessionStorage.removeItem(TRIED);
    } catch { /* без памет на раздела */ }
  }, [pathname]);
  return null;
}
