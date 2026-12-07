"use client";

/**
 * Горната лента (DECISIONS.md, 2026-12-06, ред 8).
 * - Шестте раздела; всеки отваря голям панел с видовете продукти и карта със снимка.
 * - Стои закована горе: скрива се при скрол надолу и се връща при скрол нагоре.
 * - variant="over": прозрачна върху първия екран на началната, докато страницата е най-горе.
 * - На телефон: меню на цял екран с разгъващи се раздели.
 * Текстовете и връзките са в content/menu.ts.
 */
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { sections, type SectionConfig } from "@/config/sections";
import { menuPanels, menuText, type MenuSectionId } from "@/content/menu";
import { site } from "@/content/site";
import { MyRoomCount } from "./HeartButton";
import { ArrowIcon, CloseIcon, HeartIcon, MenuIcon, PhoneIcon, SearchIcon } from "./icons";
import { Logo } from "./Logo";
import { SearchDialog } from "./SearchDialog";

const CLOSE_DELAY = 160;

/** Само разделите с панел в content/menu.ts. „За професионалисти“ не е в лентата (решение на собственика, 2026-12-07). */
const barSections = sections.filter((s): s is SectionConfig & { id: MenuSectionId } => s.id in menuPanels);

export function Header({ variant = "solid" }: { variant?: "over" | "solid" }) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [open, setOpen] = useState<MenuSectionId | null>(null);
  const [atTop, setAtTop] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [mobileSection, setMobileSection] = useState<MenuSectionId | null>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; }, [open]);

  // Скрол: най-горе → прозрачна (ако е „over“); надолу → скрита; нагоре → видима.
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setAtTop(y < 24);
      if (openRef.current) setHidden(false);
      else if (y > last + 6 && y > 140) setHidden(true);
      else if (y < last - 6 || y < 140) setHidden(false);
      last = y;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);

  // Натисната връзка → всичко се затваря (новата страница идва без презареждане).
  const closeOnLink = useCallback((e: React.MouseEvent) => {
    if (!(e.target instanceof Element) || !e.target.closest("a")) return;
    setOpen(null);
    menu.current?.close();
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);
  const show = useCallback((id: MenuSectionId) => { cancelClose(); setOpen(id); }, [cancelClose]);
  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(null), CLOSE_DELAY);
  }, [cancelClose]);
  useEffect(() => cancelClose, [cancelClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const over = variant === "over" && atTop && !open;
  const panel = open ? menuPanels[open] : null;
  const openSection = open ? sections.find((s) => s.id === open) : null;

  return (
    <>
      {variant === "solid" && <div className="hx-space" aria-hidden="true" />}
      <header
        className="hx"
        data-over={over ? "" : undefined}
        data-hidden={hidden ? "" : undefined}
        data-open={open ? "" : undefined}
        data-scrolled={!atTop ? "" : undefined}
        onMouseLeave={scheduleClose}
        onMouseEnter={cancelClose}
        onClick={closeOnLink}
      >
        <div className="hx-bar">
          <Logo className="hx-logo" />
          <nav className="hx-nav" aria-label={menuText.nav}>
            {barSections.map((s) => (
              <button
                key={s.id}
                type="button"
                className="hx-link"
                aria-expanded={open === s.id}
                aria-controls="hx-panel"
                data-current={pathname.startsWith(s.href) ? "" : undefined}
                onMouseEnter={() => show(s.id)}
                onFocus={() => show(s.id)}
                onClick={() => setOpen((v) => (v === s.id ? null : s.id))}
              >
                {s.label}
              </button>
            ))}
            <span className="hx-sep" aria-hidden="true" />
            <Link prefetch={false} href={menuText.rooms.href} className="hx-link" onMouseEnter={scheduleClose} data-current={pathname.startsWith(menuText.rooms.href) ? "" : undefined}>
              {menuText.rooms.label}
            </Link>
            <Link prefetch={false} href={menuText.visualizer.href} className="hx-link hx-link-try" onMouseEnter={scheduleClose} data-current={pathname.startsWith(menuText.visualizer.href) ? "" : undefined}>
              <span className="hx-dot" aria-hidden="true" />{menuText.visualizer.label}
            </Link>
          </nav>
          <div className="hx-actions">
            <button type="button" className="hx-ic" aria-label={menuText.search} onClick={() => setSearchOpen(true)}><SearchIcon /></button>
            <Link prefetch={false} href="/moyata-staya" className="hx-ic relative" aria-label={menuText.myRoom}><HeartIcon /><MyRoomCount /></Link>
            <a href={site.phone.href} className="hx-phone"><PhoneIcon /><span>{site.phone.display}</span></a>
            <Link prefetch={false} href={menuText.showroom.href} className="hx-visit">{menuText.showroom.label} <ArrowIcon /></Link>
            <button type="button" className="hx-ic hx-burger" aria-label={menuText.open} onClick={() => menu.current?.showModal()}><MenuIcon /></button>
          </div>
        </div>

        <div id="hx-panel" className="hx-panel" inert={!open} onMouseEnter={cancelClose}>
          {panel && openSection && (
            <div className="hx-panel-inner" key={open}>
              <div className="hx-panel-intro">
                <p className="hx-panel-title">{openSection.label}</p>
                <p className="hx-panel-lead">{panel.lead}</p>
                <Link prefetch={false} href={openSection.href} className="hx-panel-all">{panel.all} <ArrowIcon /></Link>
                <Link prefetch={false} href={menuText.promos.href} className="hx-panel-promo">{menuText.promos.label}</Link>
              </div>
              <div className="hx-panel-groups">
                {panel.groups.map((g) => (
                  <div key={g.title}>
                    <p className="hx-panel-group">{g.title}</p>
                    <ul>
                      {g.links.map((l) => (
                        <li key={l.href + l.label}><Link prefetch={false} href={l.href}>{l.label}</Link></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <Link prefetch={false} href={panel.feature.href} className="hx-feature">
                <span className="hx-feature-photo">
                  <Image src={panel.feature.image} alt={panel.feature.alt} fill sizes="360px" quality={65} />
                </span>
                <span className="hx-feature-copy">
                  <strong>{panel.feature.title}</strong>
                  <span>{panel.feature.text}</span>
                  <span className="hx-feature-action">{panel.feature.action} <ArrowIcon /></span>
                </span>
              </Link>
            </div>
          )}
        </div>
      </header>
      <div className="hx-veil" data-on={open ? "" : undefined} aria-hidden="true" onClick={() => setOpen(null)} />

      <dialog ref={menu} className="hx-mobile" aria-label={menuText.nav} onClose={() => setMobileSection(null)} onClick={closeOnLink}>
        <div className="hx-mobile-top">
          <Logo />
          <button type="button" className="hx-ic" aria-label={menuText.close} onClick={() => menu.current?.close()}><CloseIcon /></button>
        </div>
        <nav className="hx-mobile-nav" aria-label={menuText.nav}>
          {barSections.map((s, i) => {
            const p = menuPanels[s.id];
            const on = mobileSection === s.id;
            return (
              <div key={s.id} className="hx-mobile-item" style={{ "--i": i } as React.CSSProperties} data-on={on ? "" : undefined}>
                <button type="button" aria-expanded={on} onClick={() => setMobileSection(on ? null : s.id)}>
                  {s.label}<span className="hx-plus" aria-hidden="true" />
                </button>
                <div className="hx-mobile-sub" inert={!on}>
                  <div>
                    <Link prefetch={false} href={s.href} className="hx-mobile-all">{p.all} <ArrowIcon /></Link>
                    {p.groups.flatMap((g) => g.links).map((l) => (
                      <Link prefetch={false} key={l.href + l.label} href={l.href}>{l.label}</Link>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>
        <div className="hx-mobile-more">
          <Link prefetch={false} href={menuText.visualizer.href} className="hx-mobile-try"><span className="hx-dot" aria-hidden="true" />{menuText.visualizer.label} <ArrowIcon /></Link>
          <Link prefetch={false} href={menuText.rooms.href}>{menuText.rooms.label}</Link>
          <Link prefetch={false} href={menuText.promos.href}>{menuText.promos.label}</Link>
          <Link prefetch={false} href={menuText.inquiry.href}>{menuText.inquiry.label}</Link>
        </div>
        <div className="hx-mobile-cta">
          <Link prefetch={false} href={menuText.showroom.href} className="btn btn-p">Посетете шоурума <ArrowIcon /></Link>
          <a className="btn btn-o" href={site.phone.href}><PhoneIcon /> {site.phone.display}</a>
        </div>
      </dialog>
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
