"use client";

/**
 * Менюто от макета: лого, Продукти (падащо меню с шестте раздела), Помещения, Визуализатор, Шоурум,
 * търсене и сърце „Моята стая“. Без BG / EN (DECISIONS.md, решение 1).
 * variant="over" — върху снимка (бял текст, .hd-o); "solid" — върху светъл фон (.hd-s).
 * Под 1024 px менюто става бутон, който отваря меню на цял екран (ново, макетът е само за компютър).
 */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { sections } from "@/config/sections";
import { mainNav } from "@/content/navigation";
import { actions, hoursShort, site } from "@/content/site";
import { MyRoomCount } from "./HeartButton";
import { ArrowIcon, ChevronIcon, CloseIcon, HeartIcon, MenuIcon, PhoneIcon, PinIcon, SearchIcon } from "./icons";
import { Logo } from "./Logo";
import { SearchDialog } from "./SearchDialog";

export function Header({ variant = "solid" }: { variant?: "over" | "solid" }) {
  const [productsOpen, setProductsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const productsRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const menuId = useId();

  // Падащото меню се затваря с Escape и с щракване извън него.
  useEffect(() => {
    if (!productsOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setProductsOpen(false);
    const onDown = (e: PointerEvent) => {
      if (!productsRef.current?.contains(e.target as Node)) setProductsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [productsOpen]);

  return (
    <header className={`flex flex-wrap items-center justify-between gap-x-7 gap-y-3 ${variant === "over" ? "hd-o text-on-dark on-dark" : "hd-s text-fg"}`}>
      <Logo />

      <nav aria-label="Основно меню" className="hidden flex-wrap gap-x-2 gap-y-1 lg:flex">
        <div ref={productsRef} className="relative">
          <button
            type="button"
            className="nav-link"
            aria-expanded={productsOpen}
            aria-controls={panelId}
            onClick={() => setProductsOpen((o) => !o)}
          >
            {mainNav.products.label}
            <ChevronIcon className={`size-icon-xs transition-transform duration-(--m2-fast) ${productsOpen ? "rotate-180" : ""}`} />
          </button>
          <div
            id={panelId}
            hidden={!productsOpen}
            className="absolute left-0 top-full z-30 mt-3 w-dropdown max-w-[calc(100vw-var(--m2-gutter)*2)] rounded-card bg-surface p-3 text-fg shadow-pop"
          >
            <ul className="grid grid-cols-2 gap-1">
              {sections.map((s) => (
                <li key={s.id}>
                  <Link
                    href={s.href}
                    onClick={() => setProductsOpen(false)}
                    className="group flex items-center gap-3.5 rounded-thumb p-2 transition-colors duration-(--m2-fast) hover:bg-bg"
                  >
                    <SectionThumb section={s} />
                    <span className="flex flex-col">
                      <span className="font-medium">{s.label}</span>
                      <span className="text-small text-fg-secondary">{s.tagline}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href={mainNav.products.href}
              onClick={() => setProductsOpen(false)}
              className="lnk mx-2 mt-2 border-t border-line pt-1 hover:text-wine"
            >
              {mainNav.allProducts} <ArrowIcon />
            </Link>
          </div>
        </div>
        {mainNav.links.map((l) => (
          <Link key={l.href} href={l.href} className="nav-link">
            {l.label}
          </Link>
        ))}
      </nav>

      <div className="flex items-center gap-1.5">
        <button type="button" className="ic" aria-label={mainNav.search.label} onClick={() => setSearchOpen(true)}>
          <SearchIcon />
        </button>
        <Link href={mainNav.myRoom.href} className="ic relative" aria-label={mainNav.myRoom.aria}>
          <HeartIcon />
          <MyRoomCount />
        </Link>
        <button
          type="button"
          className="ic lg:hidden"
          aria-label={mainNav.menu.open}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen(true)}
        >
          <MenuIcon />
        </button>
      </div>

      <MobileMenu id={menuId} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}

function SectionThumb({ section }: { section: (typeof sections)[number] }) {
  if (!section.image) {
    return <span aria-hidden="true" className="size-hero-thumb flex-none rounded-thumb bg-wine-soft" />;
  }
  return (
    <span className="relative size-hero-thumb flex-none overflow-hidden rounded-thumb">
      <Image src={section.image.src} alt="" fill sizes="60px" className="object-cover" />
    </span>
  );
}

/** Менюто на телефон: цял екран, шестте раздела едри, после връзките и шоурума с телефона. */
function MobileMenu({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label={mainNav.menu.open}
      hidden={!open}
      className="hd-s fixed inset-0 z-50 overflow-y-auto bg-bg text-fg lg:hidden"
    >
      <div className="wrap flex min-h-full flex-col pb-8 pt-hero-top">
        <div className="flex items-center justify-between">
          <Logo />
          <button ref={closeRef} type="button" className="ic" aria-label={mainNav.menu.close} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <p className="lbl mt-8">{mainNav.products.label}</p>
        <ul className="mt-2">
          {sections.map((s) => (
            <li key={s.id} className="border-b border-line">
              <Link href={s.href} onClick={onClose} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span className="flex flex-col">
                  <span className="text-menu">{s.label}</span>
                  <span className="text-small text-fg-secondary">{s.tagline}</span>
                </span>
                <span className="arr">
                  <ArrowIcon />
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <ul className="mt-6 flex flex-col">
          {mainNav.links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} onClick={onClose} className="lnk text-lead">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-col gap-3 pt-10">
          <Link href={actions.showroom.href} onClick={onClose} className="btn btn-p w-full">
            {actions.showroom.label}
          </Link>
          <a href={site.phone.href} className="btn btn-o w-full">
            <PhoneIcon className="size-icon-sm" /> {site.phone.display}
          </a>
          <p className="mt-2 flex items-start gap-2.5 text-small text-fg-secondary">
            <PinIcon className="size-icon-sm mt-0.5" />
            <span>
              {site.showroom.city}, {site.showroom.address}
              <br />
              {hoursShort}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
