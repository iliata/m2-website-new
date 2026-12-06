"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { HeartIcon, MenuIcon, CloseIcon, SearchIcon, ArrowIcon } from "./icons";
import { Logo } from "./Logo";
import { MyRoomCount } from "./HeartButton";
import { SearchDialog } from "./SearchDialog";
import { site } from "@/content/site";

const navigation = [
  ["Каталог", "/produkti"],
  ["Помещения", "/pomeshtenia"],
  ["Визуализатор", "/vizualizator"],
  ["Промоции", "/kategorii/promotsii"],
];

export function Header({ variant = "solid" }: { variant?: "over" | "solid" }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);

  return (
    <header className={variant === "over" ? "m2-header m2-header-over" : "m2-header"}>
      <Logo />
      <nav className="m2-header-nav" aria-label="Основно меню">
        {navigation.map(([label, href]) => <Link prefetch={false} key={href} href={href}>{label}</Link>)}
      </nav>
      <div className="m2-header-actions">
        <button type="button" className="ic" aria-label="Търсене" onClick={() => setSearchOpen(true)}><SearchIcon /></button>
        <Link prefetch={false} href="/moyata-staya" className="ic relative" aria-label="Моята стая"><HeartIcon /><MyRoomCount /></Link>
        <Link prefetch={false} href="/shourum" className="m2-header-visit">Шоурум <ArrowIcon /></Link>
        <button type="button" className="ic m2-menu-trigger" aria-label="Отворете менюто" onClick={() => menu.current?.showModal()}><MenuIcon /></button>
      </div>
      <dialog ref={menu} className="m2-menu" aria-label="Основно меню" onClick={(event) => {
        if (event.target === event.currentTarget) menu.current?.close();
      }}>
        <div className="m2-menu-content">
          <div className="m2-menu-top">
            <Logo />
            <button type="button" className="ic" aria-label="Затворете менюто" onClick={() => menu.current?.close()}><CloseIcon /></button>
          </div>
          <nav aria-label="Основно меню на телефон">
            {[...navigation, ["Шоурум", "/shourum"], ["Контакти", "/kontakti"]].map(([label, href]) =>
              <Link prefetch={false} key={href} href={href} onClick={() => menu.current?.close()}>{label}<ArrowIcon /></Link>
            )}
          </nav>
          <a className="btn btn-p" href={site.phone.href}>Обадете се · {site.phone.display}</a>
        </div>
      </dialog>
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
