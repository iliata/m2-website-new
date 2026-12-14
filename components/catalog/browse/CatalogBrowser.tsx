"use client";
/**
 * Каталогът в браузъра (DECISIONS.md № 131). Готовата страница носи първата нефилтрирана страница на списъка;
 * изборът идва от адреса, а редовете за него от статичния индекс (`/idx/…`), без заявка към сървъра.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { run, stateHref, parseState, type RunOptions } from "@/lib/catalog/facets/engine";
import { collectionView, type CollectionView } from "@/lib/catalog/facets/collections";
import { filterText } from "@/content/filters";
import type { FacetDef, FacetResult, FilterState, IndexRow } from "@/lib/catalog/facets/types";
import { Shell } from "./Shell";
import { cachedRows, loadRows, recalledScroll, setUrl, useSearch, wasBack } from "./store";

export interface CatalogBrowserProps {
  base: string;
  /** файловете на индекса за този списък */
  files: string[];
  defs: FacetDef[];
  /** първата страница без филтри, сметната на сървъра със същите функции */
  initial: FacetResult;
  /** стойности от пътя (подкатегория със своя адрес) */
  fixed?: Record<string, string[]>;
  allowScene: boolean;
  layoutTitles: Record<string, string>;
  /**
   * Изгледът „По колекции“ (DECISIONS.md № 139), когато в списъка има колекции: кой изглед е подразбиращ се, от колко
   * модела нагоре група е колекция и първата страница по колекции (когато тя е подразбиращата се).
   */
  collections?: { byDefault: "kolektsii" | "produkti"; minModels: number; initial?: CollectionView };
}

const isPlain = (state: FilterState) =>
  !Object.keys(state.sets).length && state.ot === undefined && state.do === undefined && !state.tarsi && !state.bez.length && state.podredi === "rec" && state.stranitsa === 1 && !state.snimki && !state.pokazi;

export function CatalogBrowser({ base, files, defs, initial, fixed, allowScene, layoutTitles, collections }: CatalogBrowserProps) {
  const search = useSearch();
  const state = useMemo(() => parseState(new URLSearchParams(search)), [search]);
  const [rows, setRows] = useState<IndexRow[] | undefined>(() => cachedRows(files));
  const [wanted, setWanted] = useState(false);
  const [failed, setFailed] = useState(false);
  const plain = isPlain(state);
  const options = useMemo<RunOptions>(() => ({ fixed, groupLayouts: true }), [fixed]);

  // индексът се тегли, когато изборът в адреса го иска или при първото докосване на филтрите
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (rows || !(wanted || !plain)) return;
    let live = true;
    loadRows(files).then((loaded) => { if (live) setRows(loaded); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [rows, wanted, plain, files, attempt]);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const result = useMemo(() => (rows ? run(rows, defs, state, options) : plain ? initial : null), [rows, defs, state, options, plain, initial]);
  // изгледът по колекции: целият подбор (без страници), подреден по колекции със същата функция като на сървъра
  const mode = collections ? state.pokazi ?? collections.byDefault : undefined;
  const labels = useMemo(() => Object.fromEntries((defs.find((def) => def.key === "kolektsiya")?.options ?? []).map((option) => [option.v, option.l])), [defs]);
  const colView = useMemo<CollectionView | null>(() => {
    if (!collections || mode !== "kolektsii") return null;
    if (!rows) return plain ? collections.initial ?? null : null;
    const all = run(rows, defs, state, { ...options, pageSize: Infinity });
    return collectionView(rows, all.items, { base, labels, minModels: collections.minModels, fixed, page: state.stranitsa, sort: state.podredi, other: filterText.collection.other });
  }, [collections, mode, rows, plain, defs, state, options, base, labels, fixed]);
  const [lastCols, setLastCols] = useState(colView);
  if (colView && colView !== lastCols) setLastCols(colView);
  const [last, setLast] = useState(initial);
  if (result && result !== last) setLast(result);
  const compute = useMemo(() => (rows ? (draft: FilterState) => run(rows, defs, draft, options) : null), [rows, defs, options]);

  // връщане с „Назад“ от продукт: същото място в списъка, когато браузърът не го е върнал сам
  const ready = !!result;
  useEffect(() => {
    if (!ready && !failed) return;
    document.getElementById("cb-wait")?.remove();
    if (!ready) return;
    const y = recalledScroll();
    if (y !== undefined && wasBack() && Math.abs(window.scrollY - y) > 80) window.scrollTo(0, y);
  }, [ready, failed]);

  return <Shell base={base} state={state} result={result} fallback={last} defs={defs} failed={failed} onRetry={retry}
    compute={compute} ensure={() => setWanted(true)} navigate={(next, mode) => setUrl(stateHref(base, next), mode)}
    allowScene={allowScene} layoutTitles={layoutTitles}
    show={collections && mode ? { mode, byDefault: collections.byDefault, view: colView ?? (mode === "kolektsii" && !failed ? lastCols : null) } : undefined} />;
}
