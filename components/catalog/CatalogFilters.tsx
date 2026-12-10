"use client";

import { useOptimistic, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { flagLabels } from "@/content/catalog";
import { FLAG_IDS, queryHref, type CatalogQuery } from "@/lib/catalog/query";
import type { Tone } from "@/lib/catalog/types";

export type Facet = { key: "vid" | "marka" | "pomeshtenie" | "obekt" | "kolektsiya" | "pokritie" | "forma"; label: string; options: { value: string; label: string }[] };
const swatches: Record<Tone, [string, string]> = {
  white: ["Бяло", "#efede6"], light: ["Светло", "#ddc9a5"], natural: ["Топло", "#af814e"],
  grey: ["Сиво", "#a9aba9"], dark: ["Тъмно", "#5c4134"],
};
const looks = { wood: "Дървесен вид", stone: "Каменен вид" } as const;

function FacetPicker({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: Facet["options"];
  onChange: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const control = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const shown = options.filter((item) => item.label.toLocaleLowerCase("bg").includes(search.trim().toLocaleLowerCase("bg")));
  const current = options.find((item) => item.value === value)?.label;
  return <details ref={control} name="catalog-facet" className="material-picker" onToggle={(event) => setExpanded(event.currentTarget.open)} onKeyDown={(event) => {
    if (event.key === "Escape" && control.current?.open) {
      control.current.open = false;
      trigger.current?.focus();
    }
  }} onBlur={(event) => {
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
  }}>
    <summary ref={trigger} aria-label={label}><span>{label}</span><strong>{current ?? "Всички"}</strong><i aria-hidden="true" /></summary>
    {expanded && <div role="group" aria-label={`Избор · ${label}`} className="material-picker-menu" data-bar-hide>
      {options.length > 12 && <input type="search" aria-label={`Търсене · ${label}`} placeholder="Потърсете в списъка" value={search} onChange={(event) => setSearch(event.currentTarget.value)} />}
      <div className="material-picker-options">
        {!shown.length && <p>Няма съвпадения.</p>}
        {shown.map((option) => <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => {
          onChange(option.value);
          if (control.current) control.current.open = false;
          setSearch("");
          trigger.current?.focus();
        }}>{option.label}</button>)}
      </div>
    </div>}
  </details>;
}

export function CatalogFilters({ base, query, total, facets, tones, allowLook, areaFirst, showUsage }: {
  base: string; query: CatalogQuery; total: number; facets: Facet[]; tones: Tone[]; allowLook: boolean; areaFirst: boolean; showUsage: boolean;
}) {
  const router = useRouter();
  const [pending, transition] = useTransition();
  const [active, update] = useOptimistic(query);
  function change(patch: Partial<CatalogQuery>) {
    const next = { ...active, stranitsa: 1, bezInfo: undefined, ...patch };
    transition(() => { update(next); router.replace(queryHref(base, next, { stranitsa: next.stranitsa }), { scroll: false }); });
  }
  const unit = active.merka ?? (areaFirst ? "area" : "piece");
  const chips: { label: string; patch: Partial<CatalogQuery> }[] = facets.flatMap(({key,options}) => {
    const value = active[key];
    return value ? [{ label: options.find((option) => option.value === value)?.label ?? value, patch: { [key]: undefined } }] : [];
  });
  if (active.ton) chips.push({ label: swatches[active.ton][0], patch: { ton: undefined } });
  if (active.izgled) chips.push({ label: looks[active.izgled], patch: { izgled: undefined } });
  if (active.tarsi) chips.push({ label: active.tarsi, patch: { tarsi: undefined } });
  if (active.shirina) chips.push({ label: `Ширина от ${active.shirina} см`, patch: { shirina: undefined } });
  if (active.ot !== undefined || active.do !== undefined) chips.push({ label: `Цена ${active.ot ?? 0}–${active.do ?? "∞"} ${unit === "area" ? "€/м²" : "€/бр."}`, patch: { ot: undefined, do: undefined, merka: undefined } });
  for (const flag of active.za) chips.push({ label: flagLabels[flag], patch: { za: active.za.filter((item) => item !== flag) } });
  if (active.bezInfo) chips.push({ label: "Показани и непълни данни", patch: { bezInfo: undefined } });

  function select({ key, label, options }: Facet) {
    return <FacetPicker key={key} label={label} value={active[key] ?? ""} options={[{ value: "", label: "Всички" }, ...options]}
      onChange={(value) => change({ [key]: value || undefined })} />;
  }
  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const number = (key: string) => {
      const field = String(data.get(key) ?? "").trim();
      return field ? Number(field) : undefined;
    };
    const min = number("ot"), max = number("do");
    if (min !== undefined && max !== undefined && min > max) {
      const input = event.currentTarget.elements.namedItem("do") as HTMLInputElement;
      input.setCustomValidity("Горната граница трябва да е поне колкото долната.");
      input.reportValidity();
      return;
    }
    change({ ot: min, do: max, shirina: number("shirina"), merka: min !== undefined || max !== undefined ? data.get("merka") === "piece" ? "piece" : "area" : undefined });
  }

  return <section className="material-filters" aria-label="Филтри на каталога">
    <div className="material-filter-head">
      <strong role="status" aria-busy={pending}>{pending ? "Обновяваме резултатите…" : `${total.toLocaleString("bg-BG")} ${total === 1 ? "серия" : "серии"}`}</strong>
      <div className="material-view" role="group" aria-label="Изглед на снимките">
        <button type="button" aria-pressed={!active.snimki} onClick={() => change({ snimki: undefined, stranitsa: active.stranitsa })}>Мостри</button>
        <button type="button" aria-pressed={!!active.snimki} onClick={() => change({ snimki: "detail", stranitsa: active.stranitsa })}>Фотографии</button>
      </div>
    </div>
    <div className="material-visual-filters">
      {tones.length > 0 && <div role="group" aria-label="Тон">{tones.map((tone) => <button key={tone} type="button" aria-pressed={active.ton === tone} onClick={() => change({ ton: active.ton === tone ? undefined : tone })}>
        <span aria-hidden="true" style={{ background: swatches[tone][1] }} />{swatches[tone][0]}
      </button>)}</div>}
      {allowLook && <div role="group" aria-label="Външен вид">{Object.entries(looks).map(([key, label]) => {
        const value = key as keyof typeof looks;
        return <button key={key} type="button" aria-pressed={active.izgled === value} onClick={() => change({ izgled: active.izgled === value ? undefined : value })}>{label}</button>;
      })}</div>}
    </div>
    <div className="material-fields">{facets.filter(({key}) => ["vid","pomeshtenie","marka"].includes(key)).map(select)}
      <FacetPicker label="Подредба" value={active.podredi} options={[{ value: "rec", label: "Препоръчани" }, { value: "asc", label: "Най-ниска цена" }, { value: "desc", label: "Най-висока цена" }]}
        onChange={(value) => change({ podredi: value as CatalogQuery["podredi"] })} />
    </div>
    <details className="material-details">
      <summary>Цена, размер и още филтри</summary>
      <form className="material-fields" data-bar-hide onSubmit={applyRange} onInput={(event) => {
        const maximum = event.currentTarget.elements.namedItem("do") as HTMLInputElement;
        maximum.setCustomValidity("");
      }} key={`${active.ot}|${active.do}|${active.merka}|${active.shirina}`}>
        <fieldset className="material-units"><legend>Цената е в</legend>
          <label><input type="radio" name="merka" value="area" defaultChecked={unit === "area"} />€/м²</label>
          <label><input type="radio" name="merka" value="piece" defaultChecked={unit === "piece"} />€/бр.</label>
        </fieldset>
        <label>Цена от<input type="number" name="ot" min="0" max="99999" step=".01" defaultValue={active.ot} /></label>
        <label>Цена до<input type="number" name="do" min="0" max="99999" step=".01" defaultValue={active.do} /></label>
        {allowLook && <label>Ширина от (см)<input type="number" name="shirina" min="0" max="99999" step=".1" defaultValue={active.shirina} /></label>}
        <button className="btn btn-p" type="submit">Приложете диапазона</button>
      </form>
      <div className="material-fields">{facets.filter(({key}) => !["vid","pomeshtenie","marka"].includes(key)).map(select)}</div>
      {showUsage && <div className="material-visual-filters">
        <div role="group" aria-label="Ежедневна употреба">
          {FLAG_IDS.map((flag) => {
            const enabled = active.za.includes(flag);
            return <button key={flag} type="button" aria-pressed={enabled} onClick={() => change({ za: enabled ? active.za.filter((item) => item !== flag) : [...active.za, flag] })}>{flagLabels[flag]}</button>;
          })}
        </div>
      </div>}
      <form className="material-fields" data-bar-hide role="search" onSubmit={(event) => { event.preventDefault(); change({ tarsi: String(new FormData(event.currentTarget).get("tarsi") ?? "").trim() || undefined }); }}>
        <label>Име или код<input type="search" name="tarsi" key={active.tarsi} defaultValue={active.tarsi} maxLength={80} /></label>
        <button className="btn btn-o" type="submit">Търсете в раздела</button>
      </form>
    </details>
    {chips.length > 0 && <div className="material-active" aria-label="Избрани филтри">
      {chips.map(({ label, patch }) => <button key={`${Object.keys(patch).join()}:${label}`} type="button" onClick={() => change(patch)} aria-label={`Махнете филтъра ${label}`}>{label} <span aria-hidden="true">×</span></button>)}
      <button type="button" onClick={() => transition(() => router.replace(base, { scroll: false }))}>Изчистете всички</button>
    </div>}
  </section>;
}
