"use client";
/** Заявката от адреса в полето за търсене и в заглавието „Не намерихме нищо за …“ (страницата е една за всяка заявка) */
import { searchText as t } from "@/content/search";
import { setUrl, useSearch } from "./store";

export function SearchQuery({ as = "input", placeholder }: { as?: "input" | "title"; placeholder?: string }) {
  const q = (new URLSearchParams(useSearch()).get("q") ?? "").trim().slice(0, 80);
  if (as === "title") return <>{t.none.title(q)}</>;
  return <input name="q" type="search" required key={q} defaultValue={q} placeholder={placeholder} enterKeyHint="search" data-search-input
    className="h-full w-full bg-transparent text-lead outline-none placeholder:text-fg-secondary"
    onKeyDown={(event) => {
      // новата заявка сменя адреса без зареждане на страница: индексът вече е в паметта
      if (event.key !== "Enter") return;
      const value = event.currentTarget.value.trim();
      if (!value) return;
      event.preventDefault();
      setUrl(`/tarsene?q=${encodeURIComponent(value)}`);
      event.currentTarget.blur();
    }} />;
}
