"use client";
/**
 * Търсенето в браузъра (DECISIONS.md № 132): заявката идва от адреса (`?q=`), редовете от статичния индекс
 * `/idx/search.json`, а съвпаденията, поправката на грешки и филтрите се смятат тук. Сървърът не участва.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { sections } from "@/config/sections";
import { facetText } from "@/content/filters";
import { searchText as t } from "@/content/search";
import { parseState, run, stateHref } from "@/lib/catalog/facets/engine";
import Link from "next/link";
import { matchCollections, search, type SearchCards, type SearchCollection, type SearchRow } from "@/lib/catalog/facets/search";
import type { FacetDef, FacetResult, FilterState, IndexRow } from "@/lib/catalog/facets/types";
import { Shell } from "./Shell";
import { loadFile, setUrl, useSearch } from "./store";

interface SearchFile {
  rows: SearchRow[];
  labels: Record<string, Record<string, string>>;
  cols?: SearchCollection[];
}
const SEARCH_KEYS = ["razdel", "kategoria", "marka", "promo"];
/** Редовете, чиято карта (снимка, код, цвят) вече е изтеглена: главният файл носи само данните за търсене */
const carded = new WeakSet<IndexRow>();
async function loadCards(rows: SearchRow[]) {
  const names = [...new Set(rows.filter((row) => !carded.has(row)).map((row) => row.k ?? "x"))];
  const parts = new Map(await Promise.all(names.map(async (name) => [name, await loadFile<SearchCards>(`search-cards.${name}`)] as const)));
  for (const row of rows) {
    if (carded.has(row)) continue;
    const card = parts.get(row.k ?? "x")?.cards[row.id];
    if (card) row.x = [card];
    carded.add(row);
  }
}
const PER_SECTION = 8;
const BASE = "/tarsene";
const EMPTY: FacetResult = { total: 0, page: 1, pages: 1, items: [], facets: [], units: [], unknown: [], recovery: [] };
const options = (labels: Record<string, string> | undefined) =>
  Object.entries(labels ?? {}).map(([v, l]) => ({ v, l })).sort((a, b) => a.l.localeCompare(b.l, "bg"));

function defsOf(file: SearchFile): FacetDef[] {
  return [
    { key: "razdel", label: facetText.razdel.label, level: "s", kind: "check", min: 0, options: sections.map((section) => ({ v: section.id, l: section.label })) },
    { key: "kategoria", label: facetText.kategoria.label, level: "s", kind: "check", min: 0, options: options(file.labels.kategoria) },
    { key: "marka", label: facetText.marka.label, level: "s", kind: "check", min: 0, options: options(file.labels.marka) },
    { key: "promo", label: facetText.promo.label, level: "v", kind: "check", min: 0, options: [{ v: "da", l: "Само в промоция" }] },
  ];
}

export function SearchBrowser({ start, none }: {
  /** без заявка: с какво да започне посетителят */
  start: ReactNode;
  /** няма нищо за заявката: шоурумът, телефонът и разделите (заглавието с думата идва оттук) */
  none: ReactNode;
}) {
  const router = useRouter();
  const query = useSearch();
  const state = useMemo(() => parseState(new URLSearchParams(query), SEARCH_KEYS), [query]);
  const q = state.tarsi ?? "";
  const [file, setFile] = useState<SearchFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!q || file) return;
    let live = true;
    loadFile<SearchFile>("search").then((loaded) => { if (live) setFile(loaded); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [q, file, attempt]);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  // картите идват след резултата: броячът кара резултата да се сметне наново с пълните редове
  const [cardsAt, setCardsAt] = useState(0);
  const defs = useMemo(() => (file ? defsOf(file) : []), [file]);
  const outcome = useMemo(() => (file && q ? search(file.rows, q) : null), [file, q]);
  const matched = useMemo<IndexRow[]>(() => (file && outcome ? file.rows.filter((row) => outcome.scores.has(row.id)) : []), [file, outcome]);
  const compute = useMemo(() => {
    if (!outcome) return null;
    const score = (row: IndexRow) => outcome.scores.get(row.id) ?? 0;
    return (draft: FilterState, pageSize?: number) => run(matched, defs, { ...draft, tarsi: undefined }, { score, pageSize });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cardsAt: редовете са допълнени на място
  }, [outcome, matched, defs, cardsAt]);
  const result = useMemo(() => compute?.(state) ?? null, [compute, state]);
  const [last, setLast] = useState(EMPTY);
  if (result && result !== last) setLast(result);

  // точен код на продукт води направо на него; „под за хол“ и подобни водят към помощника за избор
  const exact = outcome?.exact;
  useEffect(() => {
    if (exact) {
      router.replace(exact);
      return;
    }
    if (!q || state.sets.razdel) return;
    let live = true;
    import("@/lib/catalog/discovery").then(({ spokenDiscovery, discoveryHref }) => {
      const intent = spokenDiscovery(q);
      if (live && intent) router.replace(discoveryHref(intent));
    });
    return () => { live = false; };
  }, [exact, q, state.sets.razdel, router]);

  // преглед по раздели: когато не е избран раздел и резултатите са в повече от един
  const overview = useMemo(() => {
    if (!compute || state.sets.razdel?.length || state.podredi !== "rec" || state.stranitsa > 1) return undefined;
    const all = compute(state, 100_000).items;
    const parts = sections.map((section) => ({ section, items: all.filter((item) => item.row.f.razdel?.includes(section.id)) })).filter((part) => part.items.length);
    if (parts.length < 2) return undefined;
    return parts.map(({ section, items }) => ({
      key: section.id, title: section.label, total: items.length, items: items.slice(0, PER_SECTION),
      more: items.length > PER_SECTION ? { label: t.moreIn(items.length.toLocaleString("bg-BG"), section.label), state: { ...state, sets: { ...state.sets, razdel: [section.id] }, stranitsa: 1 } } : undefined,
    }));
  }, [compute, state]);

  // картите само за това, което е на екрана: резултатите на страницата или прегледът по раздели
  const visible = useMemo(() => (overview ? overview.flatMap((part) => part.items) : result?.items ?? []).map((item) => item.row as SearchRow), [overview, result]);
  const waiting = visible.some((row) => !carded.has(row));
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    loadCards(visible).then(() => { if (live) setCardsAt((n) => n + 1); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [waiting, visible, attempt]);

  const cols = useMemo(() => (file?.cols && q ? matchCollections(file.cols, q) : []), [file, q]);
  const colsBlock = cols.length > 0 && <nav className="cb-search-cols" aria-label={t.collections} data-search-collections>
    <h2>{t.collections}</h2>
    <ul>{cols.map((col) => <li key={col.h}><Link href={col.h} prefetch={false}><strong>{col.l}</strong><span>{t.collectionIn(col.c, col.n)}</span></Link></li>)}</ul>
  </nav>;

  if (!q) return <>{start}</>;
  if (failed) return <div className="cb-failed" role="alert"><p>{t.failed}</p><button type="button" className="btn btn-o" onClick={retry}>{t.retry}</button></div>;
  if (!outcome || exact) return <p className="cb-note" role="status" data-search-loading>{t.loading}</p>;
  if (!outcome.scores.size) return <div data-search-none>{colsBlock}{none}</div>;
  if (waiting) return <p className="cb-note" role="status" data-search-loading>{t.loading}</p>;

  const fixed = outcome.corrected.length > 0;
  const note = (fixed || outcome.partial) && <p className="cb-unknown" data-search-notice>
    {fixed && <span>{t.correctedFrom(outcome.corrected.map(([typed]) => typed).join(", "))} <strong>{t.corrected(outcome.corrected.reduce((text, [typed, found]) => text.replace(typed, found), outcome.words.join(" ")))}</strong></span>}
    {outcome.partial && <span>{t.partial}</span>}
  </p>;
  return <Shell base={BASE} textKey="q" state={state} result={result} fallback={last} defs={defs} failed={false} onRetry={retry}
    compute={compute} ensure={() => undefined} navigate={(next, mode) => setUrl(stateHref(BASE, { ...next, tarsi: q }, "q"), mode)}
    allowScene={false} layoutTitles={{}} search notice={(colsBlock || note) ? <>{colsBlock}{note}</> : undefined} overview={overview}
    empty={undefined} />;
}
