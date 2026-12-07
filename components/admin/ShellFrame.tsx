"use client";

/**
 * Рамката на панела: странично меню (на компютър винаги видимо, под 1024 px се отваря с бутона „Меню“),
 * отбелязан текущ раздел, затваряне с Escape и при смяна на страницата. Менюто идва готово от сървъра (по роля).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { adminText } from "@/content/admin";
import type { NavSection } from "@/lib/admin/permissions";

function isCurrent(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

export function ShellFrame({ nav, account, roleText, children }: { nav: NavSection[]; account: React.ReactNode; roleText: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const [shownFor, setShownFor] = useState(pathname);

  // нова страница → менюто се затваря (без ефект: състоянието се сверява при рендер)
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="ad-shell" data-open={open || undefined}>
      <header className="ad-top">
        <button
          ref={toggle}
          type="button"
          className="ad-menu-btn"
          aria-expanded={open}
          aria-controls="ad-side"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="ad-burger" aria-hidden="true" />
          {open ? adminText.closeMenu : adminText.menu}
        </button>
        <Link href="/admin" className="ad-brand">
          <span className="ad-logo" aria-hidden="true">m²</span>
          {adminText.brand}
        </Link>
        <span className="ad-top-role">{roleText}</span>
      </header>

      <aside id="ad-side" className="ad-side" aria-label="Меню на панела">
        <div className="ad-side-head">
          <Link href="/admin" className="ad-brand">
            <span className="ad-logo" aria-hidden="true">m²</span>
            {adminText.brand}
          </Link>
          <span className="ad-badge" title={adminText.localNote}>
            {adminText.localBadge}
          </span>
        </div>
        <nav className="ad-nav">
          {nav.map((s) =>
            s.children ? (
              <div key={s.id} className="ad-nav-group">
                <p className="ad-nav-title">{s.label}</p>
                <ul>
                  {s.children.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={c.href}
                        className="ad-nav-link"
                        data-soon={!c.built || undefined}
                        aria-current={isCurrent(pathname, c.href) ? "page" : undefined}
                      >
                        {c.label}
                        {!c.built && <span className="sr-only"> ({adminText.upcoming})</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul key={s.id} className="ad-nav-top">
                <li>
                  <Link href={s.href!} className="ad-nav-link ad-nav-main" aria-current={isCurrent(pathname, s.href!) ? "page" : undefined}>
                    {s.label}
                  </Link>
                </li>
              </ul>
            ),
          )}
        </nav>
        {account}
      </aside>
      <button type="button" className="ad-scrim" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />

      <main id="main" className="ad-main">
        {children}
      </main>
    </div>
  );
}
