"use client";

/** Малките интерактивни части на каталога в панела: лентата на черновата, формата за промоция, редакцията на едро. */
import Link from "next/link";
import { useState } from "react";
import { catalogAdminText as t } from "@/content/admin-catalog";
import { createPromotion, discardSeriesDraft, publishSeries } from "@/lib/admin/catalog/actions";
import type { FieldDiff } from "@/lib/admin/catalog/fields";
import { ActionForm, Err, Outcome, Submit, useCatalogAction } from "./ActionForm";

const ed = t.editor;

/**
 * Стои винаги на едно място в редактора, за да остане съобщението „Публикувано“ и след като черновата изчезне.
 * Показва какво точно ще се смени на сайта (преди → след).
 */
export function DraftBar({ slug, version, diff, hasDraft, canEdit, previewHref }: { slug: string; version: number; diff: FieldDiff[]; hasDraft: boolean; canEdit: boolean; previewHref: string }) {
  const [published, onPublish, publishing] = useCatalogAction(publishSeries);
  const [discarded, onDiscard, discarding] = useCatalogAction(discardSeriesDraft);
  const hidden = (
    <>
      <input type="hidden" name="seriya" value={slug} />
      <input type="hidden" name="versia" value={version} />
    </>
  );
  return (
    <section className={hasDraft ? "ad-card ad-draft" : "ad-draft-idle"} aria-labelledby={hasDraft ? "draft-title" : undefined} data-draft={hasDraft || undefined}>
      {hasDraft && (
        <>
          <h2 id="draft-title" className="ad-h2">{ed.draftTitle}</h2>
          <p className="ad-muted">{ed.draftLead}</p>
          <table className="ad-table ad-table-compact ad-changes">
            <thead>
              <tr>
                <th scope="col">{ed.cols.field}</th>
                <th scope="col">{ed.cols.before}</th>
                <th scope="col">{ed.cols.after}</th>
              </tr>
            </thead>
            <tbody>
              {diff.map((d) => (
                <tr key={d.label}>
                  <th scope="row" data-label={ed.cols.field}>{d.label}</th>
                  <td data-label={ed.cols.before} className="ad-diff-before">{d.before}</td>
                  <td data-label={ed.cols.after} className="ad-diff-after">{d.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="ad-form-buttons">
            <Link href={previewHref} className="ad-btn ad-btn-quiet">{ed.preview}</Link>
            {canEdit && (
              <>
                <form onSubmit={onPublish}>
                  {hidden}
                  <button type="submit" className="ad-btn ad-btn-primary" disabled={publishing} aria-busy={publishing}>{ed.publish}</button>
                </form>
                <form onSubmit={onDiscard}>
                  {hidden}
                  <button type="submit" className="ad-link-btn" disabled={discarding}>{ed.discard}</button>
                </form>
              </>
            )}
          </div>
        </>
      )}
      <Outcome state={published} />
      <Outcome state={discarded} />
    </section>
  );
}

/** Нова промоция: първо преглед (стара и нова цена, първи и последен ден), после потвърждение. */
export function PromoForm({ today }: { today: string }) {
  const [state, onSubmit, pending] = useCatalogAction(createPromotion);
  const p = t.promo;
  const err = state.errors ?? {};
  const field = (name: string, id: string) => (err[name] ? { "aria-invalid": true as const, "aria-describedby": `e-${id}` } : {});
  const fieldErr = (name: string, id: string) => (err[name] ? <p id={`e-${id}`} className="ad-field-error" role="alert">{err[name]}</p> : null);
  return (
    <form key={state.status === "ok" ? state.at : "promo"} onSubmit={onSubmit} className="ad-form" noValidate>
      <div className="ad-promo-fields">
        <div className="ad-field">
          <label htmlFor="p-kod" className="ad-label">{p.code}</label>
          <input id="p-kod" name="kod" className="ad-input ad-code" autoComplete="off" inputMode="numeric" {...field("code", "kod")} />
          <p className="ad-hint">{p.codeHint}</p>
          {fieldErr("code", "kod")}
        </div>
        <div className="ad-field">
          <label htmlFor="p-promo" className="ad-label">{p.price}</label>
          <input id="p-promo" name="promo" className="ad-input" autoComplete="off" inputMode="decimal" {...field("price", "promo")} />
          <p className="ad-hint">{p.priceHint}</p>
          {fieldErr("price", "promo")}
        </div>
        <div className="ad-field">
          <label htmlFor="p-ot" className="ad-label">{p.startsOn}</label>
          <input id="p-ot" name="ot" type="date" defaultValue={today} className="ad-input" {...field("startsOn", "ot")} />
          {fieldErr("startsOn", "ot")}
        </div>
        <div className="ad-field">
          <label htmlFor="p-do" className="ad-label">{p.endsOn}</label>
          <input id="p-do" name="do" type="date" min={today} className="ad-input" {...field("endsOn", "do")} />
          <p className="ad-hint">{p.endsHint}</p>
          {fieldErr("endsOn", "do")}
        </div>
      </div>
      {state.status === "preview" && state.preview && (
        <div className="ad-conflict ad-promo-preview" role="status">
          <p className="ad-h3">{p.previewTitle}</p>
          <p>
            {state.preview.name} <span className="ad-code">{state.preview.code}</span>
          </p>
          <dl>
            <dt>{p.oldPrice}</dt>
            <dd>{state.preview.oldPrice}</dd>
            <dt>{p.newPrice}</dt>
            <dd>{state.preview.newPrice}</dd>
            <dt>{p.firstDay}</dt>
            <dd>{state.preview.firstDay}</dd>
            <dt>{p.lastDay}</dt>
            <dd>{state.preview.lastDay}</dd>
          </dl>
          <button type="submit" name="potvardi" value="1" className="ad-btn ad-btn-primary" disabled={pending} aria-busy={pending}>{p.confirm}</button>
        </div>
      )}
      <div className="ad-form-buttons">
        <button type="submit" className={state.status === "preview" ? "ad-btn ad-btn-quiet" : "ad-btn ad-btn-primary"} disabled={pending} aria-busy={pending}>{p.review}</button>
      </div>
      <Outcome state={state.status === "preview" || state.errors ? { status: "idle" } : state} />
    </form>
  );
}

export interface BulkOption {
  value: string;
  label: string;
}

/** Редакция на едро: кое поле и новата стойност. Формата е около таблицата и води към прегледа на разликите. */
export function BulkBar({ total, categories, canEdit }: { total: number; categories: BulkOption[]; canEdit: boolean }) {
  const b = t.bulk;
  const [field, setField] = useState("visible");
  if (!canEdit) return null;
  const options = (items: Record<string, string>) => Object.entries(items).map(([value, label]) => <option key={value} value={value}>{label}</option>);
  return (
    <fieldset className="ad-card ad-bulk">
      <legend className="ad-h2">{b.title}</legend>
      <p className="ad-muted">{b.lead}</p>
      <div className="ad-bulk-fields">
        <div className="ad-field">
          <label htmlFor="b-obhvat" className="ad-label">{b.scope}</label>
          <select id="b-obhvat" name="obhvat" className="ad-select" defaultValue="picked">
            <option value="picked">{b.scopePicked}</option>
            <option value="all">{b.scopeAll(total)}</option>
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="b-pole" className="ad-label">{b.field}</label>
          <select id="b-pole" name="pole" className="ad-select" value={field} onChange={(ev) => setField(ev.target.value)}>
            {options(b.fields)}
          </select>
        </div>
        {field === "rooms" ? (
          <fieldset className="ad-field ad-fieldset">
            <legend className="ad-label">{b.value}</legend>
            <div className="ad-checks">
              {Object.entries(t.room).map(([value, label]) => (
                <label key={value} className="ad-radio">
                  <input type="checkbox" name="stoynost" value={value} /> {label}
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <div className="ad-field">
            <label htmlFor="b-stoynost" className="ad-label">{b.value}</label>
            {field === "productType" ? (
              <input id="b-stoynost" name="stoynost" className="ad-input" maxLength={40} />
            ) : (
              <select id="b-stoynost" name="stoynost" className="ad-select" key={field}>
                {field === "visible" && options({ show: b.show, hide: b.hide })}
                {field === "categoryId" && categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                {field === "durability" && options(t.durability)}
                {field === "moisture" && options(t.moisture)}
                {field === "underfloorHeating" && options({ yes: t.yes, no: t.no })}
              </select>
            )}
          </div>
        )}
        <div className="ad-filter-actions">
          <button type="submit" className="ad-btn ad-btn-quiet">{b.review}</button>
        </div>
      </div>
    </fieldset>
  );
}

export { ActionForm, Err, Submit };
