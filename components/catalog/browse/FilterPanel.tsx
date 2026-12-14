"use client";
/**
 * Групите филтри (DECISIONS.md № 131): един и същ панел в страничната лента на компютър и в листа на телефон.
 * Всяка стойност е отметка с брой; стойност с 0 продукта се вижда, но не се избира. Дълъг списък има поле за
 * търсене. Техническите термини имат кратко „Какво е това?“.
 */
import { useId, useState } from "react";
import { facetText, FACETS_OPEN, filterText as t } from "@/content/filters";
import type { FacetView, FilterState } from "@/lib/catalog/facets/types";

const LONG = 10;
const FIRST = 8;
const number = (value: string) => {
  const clean = value.trim().replace(",", ".");
  return clean && /^\d{1,6}(?:\.\d{1,2})?$/u.test(clean) ? Number(clean) : undefined;
};
const money = (value: number) => value.toLocaleString("bg-BG", { maximumFractionDigits: 2 });

export interface PanelProps {
  views: FacetView[];
  state: FilterState;
  units: string[];
  unit?: string;
  priceRange?: [number, number];
  /** броячите още не са пресметнати за този избор */
  busy?: boolean;
  onToggle: (key: string, value: string) => void;
  onClear: (key: string) => void;
  onPrice: (price: { ot?: number; do?: number; merka?: string }, final: boolean) => void;
  onText?: (text: string | undefined) => void;
}

function Group({ view, selected, open, onToggle, onClear }: { view: FacetView; selected: string[]; open: boolean; onToggle: PanelProps["onToggle"]; onClear: PanelProps["onClear"] }) {
  const { def, counts } = view;
  const [search, setSearch] = useState("");
  const [all, setAll] = useState(false);
  const id = useId();
  const long = def.options.length > LONG;
  const needle = search.trim().toLocaleLowerCase("bg");
  // в дълъг списък стойностите с 0 продукта се скриват; в къс остават видими, но неактивни
  const usable = def.options.filter((option) => !long || (counts[option.v] ?? 0) > 0 || selected.includes(option.v));
  const matching = needle ? usable.filter((option) => option.l.toLocaleLowerCase("bg").includes(needle)) : usable;
  const shown = long && !all && !needle ? matching.filter((option, index) => index < FIRST || selected.includes(option.v)) : matching;
  return <details className="cb-group" open={open} data-facet={def.key}>
    <summary><span>{def.label}</span>{selected.length > 0 && <b aria-label={`избрани: ${selected.length}`}>{selected.length}</b>}<i aria-hidden="true" /></summary>
    <div className="cb-group-body">
      {def.help && <details className="cb-help"><summary>{t.help}</summary><p>{def.help}</p></details>}
      {long && <input className="cb-search" type="search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} placeholder={t.searchIn(def.label)} aria-label={t.searchIn(def.label)} />}
      <ul className={def.kind === "swatch" ? "cb-options cb-swatches" : "cb-options"} aria-labelledby={`${id}-l`}>
        <li id={`${id}-l`} hidden>{def.label}</li>
        {shown.map((option) => {
          const count = counts[option.v] ?? 0;
          const on = selected.includes(option.v);
          return <li key={option.v}>
            <label className="cb-option" data-off={!on && count === 0 ? "" : undefined}>
              <input type="checkbox" checked={on} disabled={!on && count === 0} onChange={() => onToggle(def.key, option.v)} data-value={option.v} />
              {def.kind === "swatch" && <i className="cb-dot" data-dot={`${def.key}-${option.v}`} aria-hidden="true" />}
              <span>{option.l}</span>
              <em>{count.toLocaleString("bg-BG")}</em>
            </label>
          </li>;
        })}
        {!shown.length && <li className="cb-none">{t.searchNone}</li>}
      </ul>
      {long && !needle && matching.length > FIRST && <button type="button" className="cb-more" onClick={() => setAll(!all)}>{all ? t.showLess : t.showAll(matching.length)}</button>}
      {selected.length > 0 && <button type="button" className="cb-clear" onClick={() => onClear(def.key)}>{t.clearGroup}<span className="sr-only"> · {def.label}</span></button>}
    </div>
  </details>;
}

function Price({ state, units, unit, priceRange, onPrice, onClear }: Pick<PanelProps, "state" | "units" | "unit" | "priceRange" | "onPrice" | "onClear">) {
  const [from, setFrom] = useState(state.ot !== undefined ? String(state.ot) : "");
  const [to, setTo] = useState(state.do !== undefined ? String(state.do) : "");
  const [error, setError] = useState(false);
  const id = useId();
  const active = state.ot !== undefined || state.do !== undefined;
  const send = (nextFrom: string, nextTo: string, merka: string | undefined, final: boolean) => {
    const min = number(nextFrom);
    const max = number(nextTo);
    const bad = min !== undefined && max !== undefined && min > max;
    setError(bad);
    if (!bad) onPrice({ ot: min, do: max, merka }, final);
  };
  return <details className="cb-group" open data-facet="cena">
    <summary><span>{t.price}</span>{active && <b>1</b>}<i aria-hidden="true" /></summary>
    <div className="cb-group-body">
      {units.length > 1 && <label className="cb-unit">{t.priceUnit}
        <select value={unit} onChange={(event) => send(from, to, event.currentTarget.value, true)}>
          {units.map((item) => <option key={item} value={item}>€/{item}</option>)}
        </select>
      </label>}
      <div className="cb-range">
        <label htmlFor={`${id}-ot`}>{t.priceFrom}<input id={`${id}-ot`} inputMode="decimal" autoComplete="off" value={from} placeholder={priceRange ? money(Math.floor(priceRange[0])) : ""}
          onChange={(event) => { setFrom(event.currentTarget.value); send(event.currentTarget.value, to, unit, false); }} onBlur={() => send(from, to, unit, true)}
          onKeyDown={(event) => { if (event.key === "Enter") send(from, to, unit, true); }} aria-invalid={error || undefined} aria-describedby={`${id}-n`} data-price="ot" /></label>
        <span aria-hidden="true">–</span>
        <label htmlFor={`${id}-do`}>{t.priceTo}<input id={`${id}-do`} inputMode="decimal" autoComplete="off" value={to} placeholder={priceRange ? money(Math.ceil(priceRange[1])) : ""}
          onChange={(event) => { setTo(event.currentTarget.value); send(from, event.currentTarget.value, unit, false); }} onBlur={() => send(from, to, unit, true)}
          onKeyDown={(event) => { if (event.key === "Enter") send(from, to, unit, true); }} aria-invalid={error || undefined} aria-describedby={`${id}-n`} data-price="do" /></label>
      </div>
      <p className="cb-note" id={`${id}-n`} role={error ? "alert" : undefined}>
        {error ? t.priceInvalid : priceRange && unit ? t.priceRange(money(priceRange[0]), money(priceRange[1]), unit) : t.noPriceNote}
      </p>
      {active && <button type="button" className="cb-clear" onClick={() => { setFrom(""); setTo(""); setError(false); onClear("cena"); }}>{t.clearGroup}<span className="sr-only"> · {t.price}</span></button>}
    </div>
  </details>;
}

export function FilterPanel({ views, state, units, unit, priceRange, busy, onToggle, onClear, onPrice, onText }: PanelProps) {
  let opened = 0;
  return <div className="cb-panel" aria-busy={busy || undefined}>
    {views.map((view, index) => {
      // стойност от адреса, която групата не познава (стара или сгрешена връзка), не се брои за избрана: и подборът я пропуска
      const selected = (state.sets[view.def.key] ?? []).filter((value) => view.def.options.some((option) => option.v === value));
      const open = selected.length > 0 || opened < FACETS_OPEN;
      if (open) opened++;
      // цената стои след марката (или след третата група, ако няма марка)
      const price = units.length > 0 && (view.def.key === "marka" || (index === Math.min(2, views.length - 1) && !views.some((item) => item.def.key === "marka")));
      return <div key={view.def.key} className="cb-slot">
        <Group view={view} selected={selected} open={open} onToggle={onToggle} onClear={onClear} />
        {price && <Price key={`${state.ot}|${state.do}|${unit}`} state={state} units={units} unit={unit} priceRange={priceRange} onPrice={onPrice} onClear={onClear} />}
      </div>;
    })}
    {!views.length && units.length > 0 && <Price key={`${state.ot}|${state.do}|${unit}`} state={state} units={units} unit={unit} priceRange={priceRange} onPrice={onPrice} onClear={onClear} />}
    {onText && <form className="cb-text" role="search" onSubmit={(event) => { event.preventDefault(); onText(String(new FormData(event.currentTarget).get("tarsi") ?? "").trim() || undefined); }}>
      <label>{t.textSearch.label}<input type="search" name="tarsi" key={state.tarsi} defaultValue={state.tarsi} maxLength={80} /></label>
      <button className="btn btn-o" type="submit">{t.textSearch.submit}</button>
    </form>}
  </div>;
}

export const unknownAbout = (key: string) => facetText[key]?.unknownAbout ?? facetText[key]?.label.toLocaleLowerCase("bg") ?? key;
