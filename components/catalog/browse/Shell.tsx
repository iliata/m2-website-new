"use client";
/**
 * Списъкът с филтрите около него (DECISIONS.md № 131): лента с брой и подредба, странична лента на компютър,
 * лист на телефон, избраните филтри като етикети, картите и страниците. Не знае откъде идват редовете: каталогът
 * и търсенето му подават готовия подбор и функция, която смята подбор за друг избор (за листа на телефон).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { filterText as t, sortLabels } from "@/content/filters";
import { activeCount, chips, clearAll, clearGroup, layoutGroups, pick, stateHref, toggle } from "@/lib/catalog/facets/engine";
import type { CollectionView } from "@/lib/catalog/facets/collections";
import type { FacetDef, FacetResult, FilterState, Sort } from "@/lib/catalog/facets/types";
import { CollectionCard } from "./CollectionCard";
import { FilterPanel, unknownAbout } from "./FilterPanel";
import { MaterialCard } from "./MaterialCard";

const SORTS = Object.keys(sortLabels) as Sort[];

export interface ShellProps {
  base: string;
  textKey?: "tarsi" | "q";
  state: FilterState;
  /** подборът за избора в адреса; null, докато индексът се зарежда */
  result: FacetResult | null;
  /** последният показан подбор: остава на екрана, докато новият се смята */
  fallback: FacetResult;
  defs: FacetDef[];
  failed: boolean;
  onRetry: () => void;
  /** подбор за друг избор (листът на телефон брои, преди да приложи); null, докато индексът не е зареден */
  compute: ((draft: FilterState) => FacetResult) | null;
  /** започва зареждането на индекса (първо докосване на филтрите) */
  ensure: () => void;
  navigate: (next: FilterState, mode?: "push" | "replace") => void;
  allowScene: boolean;
  layoutTitles: Record<string, string>;
  /** търсенето пази заявката при „Изчисти всички“ и няма поле „Име или код“ */
  search?: boolean;
  /** какво се показва при 0 резултата без филтри (търсенето: предложения) */
  empty?: ReactNode;
  /** бележка над списъка (търсенето: поправена дума, най-близки резултати) */
  notice?: ReactNode;
  /** изгледът „По колекции“ (DECISIONS.md № 139): кой е избран и списъкът за него, когато е готов */
  show?: { mode: "kolektsii" | "produkti"; byDefault: "kolektsii" | "produkti"; view: CollectionView | null };
  /** преглед по раздели вместо един списък (търсенето без избран раздел) */
  overview?: { key: string; title: string; total: number; items: FacetResult["items"]; more?: { label: string; state: FilterState } }[];
}

export function Shell({ base, textKey = "tarsi", state, result, fallback, defs, failed, onRetry, compute, ensure, navigate, allowScene, layoutTitles, search, empty, notice, overview, show }: ShellProps) {
  const shown = result ?? fallback;
  const cols = show?.mode === "kolektsii" ? show.view : null;
  const busy = !result || (show?.mode === "kolektsii" && !cols);
  const pageNow = cols?.page ?? shown.page;
  const pagesNow = cols?.pages ?? shown.pages;
  const scene = !!state.snimki;
  const unit = state.merka && shown.units.includes(state.merka) ? state.merka : shown.units[0];
  const active = activeCount(state, !search);
  const tags = chips(state, defs, unit, !search);
  const grouped = state.podredi === "rec" && !search;
  const groups = layoutGroups(shown.items, grouped);
  const top = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<FilterState | null>(null);
  const drafted = useMemo(() => (draft && compute ? compute(draft) : null), [draft, compute]);
  const sheetView = drafted ?? shown;
  const sheetState = draft ?? state;

  const go = (next: FilterState, mode: "push" | "replace" = "push") => {
    ensure();
    navigate(next, mode);
  };
  /** след „махни филтъра“ от празния списък новите карти да не остават под лепкавата лента */
  const recover = (next: FilterState) => {
    go(next);
    top.current?.scrollIntoView({ block: "start" });
  };
  const toPage = (page: number) => {
    go({ ...state, stranitsa: page });
    top.current?.scrollIntoView({ block: "start" });
  };
  const open = () => {
    ensure();
    setDraft(state);
    sheet.current?.showModal();
  };
  const close = (apply: boolean) => {
    if (apply && draft) navigate({ ...draft, stranitsa: 1 });
    sheet.current?.close();
  };
  useEffect(() => {
    const node = sheet.current;
    if (!node) return;
    const closed = () => {
      setDraft(null);
      opener.current?.focus();
    };
    node.addEventListener("close", closed);
    return () => node.removeEventListener("close", closed);
  }, []);

  const sortControl = (value: Sort, onChange: (sort: Sort) => void, id: string) => <label className="cb-sort" htmlFor={id}>
    <span>{t.sort}</span>
    <select id={id} value={value} onChange={(event) => onChange(event.currentTarget.value as Sort)} data-sort>
      {SORTS.map((sort) => <option key={sort} value={sort}>{sortLabels[sort]}</option>)}
    </select>
  </label>;

  return <div className="cb" data-busy={busy ? "" : undefined} data-browse>
    <aside className="cb-side" aria-label={t.title} onPointerDown={ensure} onFocus={ensure}>
      <h2 className="cb-side-title">{t.title}{active > 0 && <button type="button" className="cb-clear" onClick={() => go(clearAll(state, search))}>{t.clearAll}</button>}</h2>
      <FilterPanel views={shown.facets} state={state} units={shown.units} unit={unit} priceRange={shown.priceRange} busy={busy}
        onToggle={(key, value) => go(toggle(state, key, value))} onClear={(key) => go(clearGroup(state, key))}
        onPrice={(price, final) => { if (final) go({ ...state, ot: price.ot, do: price.do, merka: price.merka, stranitsa: 1 }); }}
        onText={search ? undefined : (text) => go({ ...state, tarsi: text, stranitsa: 1 })} />
    </aside>

    <section className="cb-main" id="mostri" ref={top} aria-label={t.results}>
      <div className="cb-bar" data-bar-hide>
        <p className="cb-total" role="status" aria-live="polite"><strong data-total>{t.count(shown.total)}</strong>{cols && <span className="cb-total-cols" data-collections={cols.collections}> · {t.collection.summary(cols.collections, cols.singles)}</span>}{busy && !failed && <span className="sr-only"> · {t.updating}</span>}</p>
        <button type="button" ref={opener} className="cb-open" onClick={open} aria-haspopup="dialog" data-open-filters>
          <i aria-hidden="true" />{t.openButton}{active > 0 && <b aria-label={t.activeFilters(active)}>{active}</b>}
        </button>
        {show && <div className="cb-view cb-show" role="group" aria-label={t.show.label} data-show={show.mode}>
          <button type="button" aria-pressed={show.mode === "kolektsii"} onClick={() => go({ ...state, pokazi: show.byDefault === "kolektsii" ? undefined : "kolektsii", stranitsa: 1 })} data-show-collections>{t.show.collections}</button>
          <button type="button" aria-pressed={show.mode === "produkti"} onClick={() => go({ ...state, pokazi: show.byDefault === "produkti" ? undefined : "produkti", stranitsa: 1 })} data-show-products>{t.show.products}</button>
        </div>}
        {allowScene && show?.mode !== "kolektsii" && <div className="cb-view" role="group" aria-label={t.view.label}>
          <button type="button" aria-pressed={!scene} onClick={() => go({ ...state, snimki: undefined }, "replace")}>{t.view.product}</button>
          <button type="button" aria-pressed={scene} onClick={() => go({ ...state, snimki: "detail" }, "replace")}>{t.view.scene}</button>
        </div>}
        {sortControl(state.podredi, (sort) => go({ ...state, podredi: sort, stranitsa: 1 }), "cb-sort")}
      </div>

      {tags.length > 0 && <ul className="cb-chips" aria-label={t.chosen}>
        {tags.map((tag) => <li key={`${tag.key}:${tag.value ?? ""}`}>
          <button type="button" onClick={() => go(tag.value ? toggle(state, tag.key, tag.value) : clearGroup(state, tag.key))} aria-label={t.remove(tag.label)} data-chip={tag.key}>
            <span>{tag.label}</span><i aria-hidden="true">×</i>
          </button>
        </li>)}
        <li><button type="button" className="cb-chips-clear" onClick={() => go(clearAll(state, search))}>{t.clearAll}</button></li>
      </ul>}

      {failed && <div className="cb-failed" role="alert"><p>{t.failed}</p><button type="button" className="btn btn-o" onClick={onRetry}>{t.retry}</button></div>}

      {shown.unknown.map((item) => <p className="cb-unknown" key={item.key}>
        {t.unknown(item.count.toLocaleString("bg-BG"), unknownAbout(item.key))}
        <button type="button" onClick={() => go({ ...state, bez: [...state.bez, item.key], stranitsa: 1 })}>{t.unknownShow}</button>
      </p>)}

      {notice}

      <div className="material-shelf cb-shelf">
        {overview?.map((part) => <section className="material-set cb-part" key={part.key} aria-labelledby={`cb-part-${part.key}`} data-part={part.key}>
          <div className="cb-part-head">
            <h2 className="material-set-title" id={`cb-part-${part.key}`}>{part.title} <span>· {part.total.toLocaleString("bg-BG")}</span></h2>
            {part.more && <a className="m2-text-link" href={stateHref(base, part.more.state, textKey)} onClick={(event) => { event.preventDefault(); go(part.more!.state); top.current?.scrollIntoView({ block: "start" }); }}>{part.more.label}</a>}
          </div>
          <div className="material-grid" data-layout="mixed">
            {part.items.map(({ row, variants, lead }, index) => {
              const chosen = pick(row, variants, scene, lead);
              return <MaterialCard key={row.id} row={row} lead={chosen.lead} swatches={chosen.swatches} scene={scene} index={index} />;
            })}
          </div>
        </section>)}
        {cols && cols.groups.map((part, group) => <div className="material-set cb-col-set" key={`${part.title}-${group}`} data-maker={part.title || undefined}>
          {part.title && <h2 className="material-set-title">{part.title}</h2>}
          <div className="material-grid" data-layout="mixed">
            {part.entries.map((entry, index) => {
              if (entry.col) return <CollectionCard key={`c-${entry.col.key}`} card={entry.col} index={group === 0 ? index : 1} />;
              const chosen = pick(entry.item.row, entry.item.variants, false, entry.item.lead);
              return <MaterialCard key={entry.item.row.id} row={entry.item.row} lead={chosen.lead} swatches={chosen.swatches} scene={false} index={group === 0 ? index : 1} />;
            })}
          </div>
        </div>)}
        {!overview && !cols && show?.mode !== "kolektsii" && groups.map(({ layout, items }, group) => <div className="material-set" key={`${layout}-${group}`}>
          {groups.length > 1 && grouped && layoutTitles[layout] && <h2 className="material-set-title">{layoutTitles[layout]}</h2>}
          <div className="material-grid" data-layout={layout}>
            {items.map(({ row, variants, lead }, index) => {
              const chosen = pick(row, variants, scene, lead);
              return <MaterialCard key={row.id} row={row} lead={chosen.lead} swatches={chosen.swatches} scene={scene} index={group === 0 ? index : 1} />;
            })}
          </div>
        </div>)}
        {shown.total === 0 && !busy && (active > 0 || !empty ? <div className="material-empty cb-empty" data-empty>
          <h2>{t.empty.title}</h2>
          {shown.recovery.length > 0 ? <>
            <p>{t.empty.text}</p>
            <ul>{shown.recovery.map((item) => <li key={item.key}>
              <button type="button" className="btn btn-o" onClick={() => recover(clearGroup(state, item.key))} data-recover={item.key}>{t.empty.remove(item.label, t.count(item.total))}</button>
            </li>)}</ul>
          </> : <p>{t.empty.none}</p>}
          <button type="button" className="btn btn-p" onClick={() => recover(clearAll(state, search))}>{t.clearAll}</button>
        </div> : empty)}
      </div>

      {pagesNow > 1 && !overview && <nav className="material-pagination" aria-label={t.pages}>
        {pageNow > 1 && <a href={stateHref(base, { ...state, stranitsa: pageNow - 1 }, textKey)} onClick={(event) => { event.preventDefault(); toPage(pageNow - 1); }} data-page="prev">{t.prev}</a>}
        <span>{t.page(pageNow, pagesNow)}</span>
        {pageNow < pagesNow && <a href={stateHref(base, { ...state, stranitsa: pageNow + 1 }, textKey)} onClick={(event) => { event.preventDefault(); toPage(pageNow + 1); }} data-page="next">{t.next}</a>}
      </nav>}
    </section>

    <dialog ref={sheet} className="cb-sheet" aria-labelledby="cb-sheet-title" data-bar-hide onClick={(event) => { if (event.target === event.currentTarget) close(false); }}>
      {draft && <div className="cb-sheet-box">
        <header><h2 id="cb-sheet-title">{t.sheetTitle}</h2><button type="button" className="cb-x" onClick={() => close(false)} aria-label={t.close}>×</button></header>
        <div className="cb-sheet-body">
          {sortControl(sheetState.podredi, (sort) => setDraft({ ...sheetState, podredi: sort }), "cb-sort-sheet")}
          {!compute && !failed && <p className="cb-note" role="status">{t.loading}</p>}
          {failed && <div className="cb-failed" role="alert"><p>{t.failed}</p><button type="button" className="btn btn-o" onClick={onRetry}>{t.retry}</button></div>}
          <FilterPanel views={sheetView.facets} state={sheetState} units={sheetView.units} unit={sheetState.merka && sheetView.units.includes(sheetState.merka) ? sheetState.merka : sheetView.units[0]}
            priceRange={sheetView.priceRange} busy={!compute}
            onToggle={(key, value) => setDraft(toggle(sheetState, key, value))} onClear={(key) => setDraft(clearGroup(sheetState, key))}
            onPrice={(price) => setDraft({ ...sheetState, ot: price.ot, do: price.do, merka: price.merka })}
            onText={search ? undefined : (text) => setDraft({ ...sheetState, tarsi: text })} />
        </div>
        <footer>
          <button type="button" className="btn btn-o" onClick={() => setDraft(clearAll(sheetState, search))} disabled={activeCount(sheetState, !search) === 0}>{t.clearAll}</button>
          <button type="button" className="btn btn-p" onClick={() => close(true)} data-apply>{t.apply(t.count(sheetView.total))}</button>
        </footer>
      </div>}
    </dialog>
  </div>;
}
