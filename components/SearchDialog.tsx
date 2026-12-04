"use client";

/**
 * Търсенето (ново, в макета е само иконка). Изпраща към /tarsene?q=… (app/tarsene/page.tsx, lib/catalog/search.ts).
 * Ползва вградения <dialog>: фокусът остава вътре, Escape затваря.
 */
import { useEffect, useRef } from "react";
import { mainNav } from "@/content/navigation";
import { CloseIcon, SearchIcon } from "./icons";

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={mainNav.search.label}
      className="mx-auto mt-search-offset w-[calc(100%-var(--m2-gutter)*2)] max-w-search rounded-card bg-surface p-0 text-fg shadow-pop backdrop:bg-overlay"
    >
      <form action={mainNav.search.action} method="get" role="search" className="flex items-center gap-2 p-2">
        <label className="flex min-h-button flex-1 items-center gap-3 rounded-pill bg-bg px-5">
          <SearchIcon className="size-icon text-fg-secondary" />
          <span className="sr-only">{mainNav.search.label}</span>
          <input
            name="q"
            type="search"
            autoFocus
            required
            placeholder={mainNav.search.placeholder}
            className="h-full w-full bg-transparent text-lead outline-none placeholder:text-fg-secondary"
          />
        </label>
        <button type="submit" className="btn btn-p max-sm:hidden">
          {mainNav.search.submit}
        </button>
        <button type="button" className="ic" aria-label="Затворете търсенето" onClick={onClose}>
          <CloseIcon />
        </button>
      </form>
    </dialog>
  );
}
