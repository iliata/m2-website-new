"use client";

/**
 * Редакторите на записите на съдържанието. Всеки е форма около `DocForm`: полетата пишат в записа в паметта,
 * „Запази черновата“ и „Публикувай“ го пращат на сървъра, който проверява всичко отново.
 */
import { useId, useState } from "react";
import { blockHint, blockLabel, contentAdminText as t, factLabel, pageLabel, weekDayLabel } from "@/content/admin-content";
import { MAX_VISIT_PHOTOS } from "@/lib/admin/content/limits";
import { FAQ_PAGES, type DateException, type FaqItem, type HomeBlocks, type PageDoc, type PageId, type PageSection } from "@/lib/content/types";
import { AreaField, CheckField, DocForm, ImageFields, LinesField, LinkFields, ListField, PhoneList, SelectField, StringList, TextField, getAt, useDoc } from "./DocForm";

interface Base<T> {
  recordKey: string;
  version: number;
  initial: T;
  canEdit: boolean;
  canPublish: boolean;
}

const f = t.fields;

/* ───────────────────────── Началната страница ───────────────────────── */

export interface SeriesOption {
  slug: string;
  name: string;
}

function BlockHead({ id, optional }: { id: keyof HomeBlocks; optional?: boolean }) {
  return (
    <>
      <TextField path={[id, "label"]} label={f.label} max={60} />
      <LinesField path={[id, "title"]} label={f.titleLines} hint={optional ? `${t.list.lines} ${blockHint[id]}` : undefined} />
    </>
  );
}

function SeriesPicker({ options, missing }: { options: SeriesOption[]; missing: string[] }) {
  const { doc, set, errors, disabled } = useDoc();
  const picked = (getAt(doc, ["offers", "series"]) as string[]) ?? [];
  const [query, setQuery] = useState("");
  const id = useId();
  const byKey = new Map(options.map((o) => [o.slug, o.name]));
  const add = () => {
    const q = query.trim();
    const hit = options.find((o) => o.slug === q || `${o.name} (${o.slug})` === q || o.name.toLocaleLowerCase("bg") === q.toLocaleLowerCase("bg"));
    if (!hit || picked.includes(hit.slug) || picked.length >= 8) return;
    set(["offers", "series"], [...picked, hit.slug]);
    setQuery("");
  };
  const error = errors["offers.series"];
  return (
    <fieldset className="ad-field ad-fieldset">
      <legend className="ad-label">{t.home.pickSeries}</legend>
      <p className="ad-hint" id={`${id}-h`}>{t.home.pickSeriesHint}</p>
      {missing.length > 0 && <p className="ad-alert-text" role="status">{t.home.signal(missing.length)}</p>}
      <ol className="ad-list-items">
        {picked.map((slug, i) => (
          <li key={slug} className="ad-list-item" data-missing={missing.includes(slug) || !byKey.has(slug) || undefined}>
            <div className="ad-list-body">
              <strong>{byKey.get(slug) ?? slug}</strong> <span className="ad-small ad-muted">{slug}</span>
              {(missing.includes(slug) || !byKey.has(slug)) && <p className="ad-alert-text">{t.home.seriesGone}</p>}
            </div>
            {!disabled && (
              <div className="ad-list-tools">
                <button type="button" className="ad-btn ad-btn-quiet ad-btn-small" disabled={i === 0} onClick={() => set(["offers", "series"], swap(picked, i, i - 1))} aria-label={t.list.moveUp(byKey.get(slug) ?? slug)}>{t.list.up}</button>
                <button type="button" className="ad-btn ad-btn-quiet ad-btn-small" disabled={i === picked.length - 1} onClick={() => set(["offers", "series"], swap(picked, i, i + 1))} aria-label={t.list.moveDown(byKey.get(slug) ?? slug)}>{t.list.down}</button>
                <button type="button" className="ad-link-btn" onClick={() => set(["offers", "series"], picked.filter((s) => s !== slug))} aria-label={t.list.removeOne(byKey.get(slug) ?? slug)}>{t.list.remove}</button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!disabled && picked.length < 8 && (
        <div className="ad-form-inline">
          <div className="ad-field">
            <label htmlFor={id} className="ad-label">{t.home.seriesSearch}</label>
            <input id={id} list={`${id}-list`} className="ad-input" value={query} onChange={(ev) => setQuery(ev.target.value)} onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); add(); } }} aria-describedby={`${id}-h`} />
            <datalist id={`${id}-list`}>
              {options.map((o) => <option key={o.slug} value={`${o.name} (${o.slug})`} />)}
            </datalist>
          </div>
          <button type="button" className="ad-btn ad-btn-quiet" onClick={add}>{t.home.addSeries}</button>
        </div>
      )}
      {error && <p className="ad-field-error" role="alert">{error}</p>}
    </fieldset>
  );
}

const swap = <T,>(list: T[], a: number, b: number) => {
  const next = [...list];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
};

function ClearBlock({ id }: { id: "banner" | "story" }) {
  const { set, disabled } = useDoc();
  if (disabled) return null;
  return (
    <button type="button" className="ad-link-btn" onClick={() => set([id], { label: "", title: [], text: "", image: null, action: null })}>{t.home.clear}</button>
  );
}

export function HomeEditor({ series, missing, ...p }: Base<HomeBlocks> & { series: SeriesOption[]; missing: string[] }) {
  const block = (id: keyof HomeBlocks, body: React.ReactNode) => (
    <section className="ad-card ad-block" aria-labelledby={`b-${id}`}>
      <h2 id={`b-${id}`} className="ad-h2">{blockLabel[id]}</h2>
      <p className="ad-muted">{blockHint[id]}</p>
      {body}
    </section>
  );
  return (
    <DocForm {...p}>
      <p className="ad-hint">{t.home.hero}</p>
      {block("materials", <><BlockHead id="materials" /><AreaField path={["materials", "text"]} label={f.text} rows={2} max={400} /><LinkFields path={["materials", "link"]} /></>)}
      {block("try", <><BlockHead id="try" /><AreaField path={["try", "text"]} label={f.text} rows={2} max={400} /><LinkFields path={["try", "action"]} /></>)}
      {block("rooms", <><BlockHead id="rooms" /><AreaField path={["rooms", "text"]} label={f.text} rows={2} max={400} /></>)}
      {block("offers", <><BlockHead id="offers" /><LinkFields path={["offers", "link"]} /><SeriesPicker options={series} missing={missing} /></>)}
      {block("banner", <OptionalBlock id="banner" />)}
      {block("story", <OptionalBlock id="story" />)}
      {block("visit", <><BlockHead id="visit" /><AreaField path={["visit", "text"]} label={f.text} rows={2} max={400} /><LinkFields path={["visit", "action"]} /><ImageFields path={["visit", "image"]} /></>)}
    </DocForm>
  );
}

function OptionalBlock({ id }: { id: "banner" | "story" }) {
  const { doc, set } = useDoc();
  const b = getAt(doc, [id]) as HomeBlocks["banner"];
  const empty = !b.title.length && !b.text && !b.image && !b.action && !b.label;
  return (
    <>
      {empty && <p className="ad-chip">{t.home.optionalEmpty}</p>}
      <BlockHead id={id} optional />
      <AreaField path={[id, "text"]} label={f.text} rows={2} max={400} />
      {b.image ? <ImageFields path={[id, "image"]} /> : <AddPart label={`${f.imageSrc}: ${t.list.add}`} onAdd={() => set([id, "image"], { src: "", alt: "" })} />}
      {b.action ? <LinkFields path={[id, "action"]} /> : <AddPart label={`${f.linkLabel}: ${t.list.add}`} onAdd={() => set([id, "action"], { label: "", href: "" })} />}
      <ClearBlock id={id} />
    </>
  );
}

function AddPart({ label, onAdd }: { label: string; onAdd: () => void }) {
  const { disabled } = useDoc();
  if (disabled) return null;
  return <button type="button" className="ad-btn ad-btn-quiet" onClick={onAdd}>{label}</button>;
}

/* ───────────────────────── Страниците ───────────────────────── */

export function PageEditor({ pageId, ...p }: Base<PageDoc> & { pageId: PageId }) {
  const legal = pageId === "obshti-uslovia" || pageId === "politika-za-poveritelnost";
  const contacts = pageId === "kontakti";
  const steps = pageId === "shourum";
  return (
    <DocForm {...p}>
      <section className="ad-card">
        {!legal && <TextField path={["label"]} label={f.label} max={60} />}
        <LinesField path={["title"]} label={legal ? f.title : f.titleLines} />
        {(contacts || steps) && <AreaField path={["lead"]} label={f.lead} rows={2} max={500} />}
        {!contacts && !steps && <AreaField path={["intro"]} label={f.intro} hint={f.htmlHint} rows={6} code />}
        {contacts && <p className="ad-hint">{t.pages.locationsNote}</p>}
      </section>
      <section className="ad-card">
        <ListField<PageSection>
          path={["sections"]}
          legend={contacts ? t.pages.departments : steps ? t.pages.steps : t.pages.sections}
          addLabel={contacts ? t.pages.addDepartment : steps ? t.pages.addStep : t.pages.addSection}
          blank={() => (contacts ? { id: "", title: "", body: "", group: "", phones: [], emails: [] } : steps ? { id: "", title: "", body: "", link: null } : { id: "", title: "", body: "" })}
          name={(s, i) => s.title || `${t.pages.section} ${i + 1}`}
          max={40}
          item={(i) => (
            <>
              <TextField path={["sections", i, "title"]} label={contacts ? t.pages.department : steps ? t.pages.step : t.pages.sectionTitle} max={160} wide />
              {contacts ? (
                <>
                  <TextField path={["sections", i, "group"]} label={f.group} max={80} />
                  <PhoneList path={["sections", i, "phones"]} />
                  <StringList path={["sections", i, "emails"]} legend={f.emails} itemLabel={f.email} addLabel={t.list.add} />
                </>
              ) : steps ? (
                <>
                  <AreaField path={["sections", i, "body"]} label={t.pages.stepText} rows={3} max={600} />
                  <StepLink i={i} />
                </>
              ) : (
                <AreaField path={["sections", i, "body"]} label={t.pages.sectionBody} hint={f.htmlHint} rows={8} code />
              )}
            </>
          )}
        />
      </section>
    </DocForm>
  );
}

function StepLink({ i }: { i: number }) {
  const { doc, set } = useDoc();
  const link = getAt(doc, ["sections", i, "link"]);
  if (!link) return <AddPart label={`${t.pages.stepLink}: ${t.list.add}`} onAdd={() => set(["sections", i, "link"], { label: "", href: "" })} />;
  return <LinkFields path={["sections", i, "link"]} />;
}

/* ───────────────────────── Въпроси ───────────────────────── */

export function FaqEditor(p: Base<{ items: FaqItem[] }>) {
  return (
    <DocForm {...p}>
      <section className="ad-card">
        <ListField<FaqItem>
          path={["items"]}
          legend={t.pages.faqTitle}
          hint={t.pages.faqLead}
          addLabel={t.pages.addQuestion}
          blank={() => ({ id: "", page: "uslugi", q: "", a: "" })}
          name={(x, i) => x.q || `${t.pages.question} ${i + 1}`}
          max={120}
          item={(i) => (
            <>
              <SelectField path={["items", i, "page"]} label={t.pages.page} options={FAQ_PAGES.map((id) => ({ value: id, label: pageLabel[id] }))} />
              <TextField path={["items", i, "q"]} label={t.pages.question} max={240} wide />
              <AreaField path={["items", i, "a"]} label={t.pages.answer} hint={f.htmlHint} rows={4} />
            </>
          )}
        />
      </section>
    </DocForm>
  );
}

/* ───────────────────────── Статия ───────────────────────── */

export interface PostForm {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  image: string | null;
  imageAlt: string;
  date: string;
  publishDate: string;
  publishTime: string;
  seoTitle: string;
  seoDescription: string;
  order: number;
  archived: boolean;
}

export function PostEditor(p: Base<PostForm>) {
  return (
    <DocForm {...p}>
      <section className="ad-card">
        <TextField path={["title"]} label={f.title} max={160} wide />
        <TextField path={["slug"]} label={t.blog.slug} hint={t.blog.slugHint} max={100} wide />
        <AreaField path={["excerpt"]} label={t.blog.excerpt} hint={t.blog.excerptHint} rows={2} max={400} />
        <AreaField path={["body"]} label={t.blog.body} hint={f.htmlHint} rows={16} code />
        <div className="ad-field-row">
          <TextField path={["image"]} label={t.blog.image} hint={f.imageSrcHint} placeholder="/img/…" />
          <TextField path={["imageAlt"]} label={t.blog.imageAlt} max={200} />
        </div>
      </section>
      <section className="ad-card">
        <div className="ad-field-row">
          <TextField path={["date"]} label={t.blog.date} type="date" />
          <TextField path={["publishDate"]} label={t.blog.publishDate} type="date" hint={t.blog.publishHint} />
          <TextField path={["publishTime"]} label={t.blog.publishTime} type="time" />
        </div>
        <SeoFields auto={`${(p.initial.title || "…")} | М2 Флорингс`} />
        <CheckField path={["archived"]} label={t.blog.archived} hint={t.blog.archivedHint} />
      </section>
    </DocForm>
  );
}

function SeoFields({ auto }: { auto: string }) {
  const { doc } = useDoc();
  const title = (getAt(doc, ["seoTitle"]) as string) || auto;
  const description = (getAt(doc, ["seoDescription"]) as string) || (getAt(doc, ["excerpt"]) as string) || "";
  return (
    <>
      <TextField path={["seoTitle"]} label={t.blog.seoTitle} hint={t.blog.seoTitleHint(auto)} max={90} wide />
      <AreaField path={["seoDescription"]} label={t.blog.seoDescription} hint={t.blog.seoDescriptionHint} rows={2} max={300} />
      <GooglePreview title={title} description={description} />
    </>
  );
}

export function GooglePreview({ title, description, path }: { title: string; description: string; path?: string }) {
  return (
    <div className="ad-google" aria-label={t.seo.previewTitle}>
      <p className="ad-small ad-muted">{t.seo.previewTitle}</p>
      {path && <p className="ad-small ad-muted">{path}</p>}
      <p className="ad-google-title">{title}</p>
      <p className="ad-google-text">{description}</p>
    </div>
  );
}

/* ───────────────────────── Обект и работно време ───────────────────────── */

const ORDER = [1, 2, 3, 4, 5, 6, 0];

function WeekRow({ d }: { d: number }) {
  const { doc, set, errors, disabled } = useDoc();
  const h = getAt(doc, ["week", d]) as { open: string; close: string } | null;
  const id = useId();
  return (
    <tr>
      <th scope="row" data-label={t.locations.day}>{weekDayLabel[d]}</th>
      <td data-label={t.locations.closed}>
        <input type="checkbox" checked={!h} disabled={disabled} onChange={(ev) => set(["week", d], ev.target.checked ? null : { open: "09:00", close: "18:00" })} aria-label={`${weekDayLabel[d]}: ${t.locations.closed}`} />
      </td>
      <td data-label={t.locations.open}>
        {h && <input type="time" className="ad-input ad-input-small" value={h.open} disabled={disabled} onChange={(ev) => set(["week", d, "open"], ev.target.value)} aria-label={`${weekDayLabel[d]}: ${t.locations.open}`} aria-invalid={errors[`week.${d}.open`] ? true : undefined} aria-describedby={errors[`week.${d}.open`] || errors[`week.${d}.close`] ? `${id}-e` : undefined} />}
      </td>
      <td data-label={t.locations.close}>
        {h && <input type="time" className="ad-input ad-input-small" value={h.close} disabled={disabled} onChange={(ev) => set(["week", d, "close"], ev.target.value)} aria-label={`${weekDayLabel[d]}: ${t.locations.close}`} aria-invalid={errors[`week.${d}.close`] ? true : undefined} />}
        {(errors[`week.${d}.open`] || errors[`week.${d}.close`]) && <p id={`${id}-e`} className="ad-field-error" role="alert">{errors[`week.${d}.open`] ?? errors[`week.${d}.close`]}</p>}
      </td>
    </tr>
  );
}

function ExceptionItem({ i }: { i: number }) {
  const { doc, set } = useDoc();
  const ex = getAt(doc, ["exceptions", i]) as DateException;
  return (
    <div className="ad-field-row">
      <TextField path={["exceptions", i, "date"]} label={t.locations.date} type="date" />
      <div className="ad-field">
        <label className="ad-radio">
          <input type="checkbox" checked={ex.closed} onChange={(ev) => set(["exceptions", i], { ...ex, closed: ev.target.checked, open: ev.target.checked ? null : ex.open ?? "10:00", close: ev.target.checked ? null : ex.close ?? "14:00" })} /> {t.locations.closedThatDay}
        </label>
      </div>
      {!ex.closed && (
        <>
          <TextField path={["exceptions", i, "open"]} label={t.locations.open} type="time" />
          <TextField path={["exceptions", i, "close"]} label={t.locations.close} type="time" />
        </>
      )}
      <TextField path={["exceptions", i, "note"]} label={t.locations.note} max={120} />
    </div>
  );
}

export function LocationEditor(p: Base<unknown>) {
  return (
    <DocForm {...p}>
      <section className="ad-card">
        <div className="ad-field-row">
          <TextField path={["name"]} label={t.locations.name} max={80} />
          <TextField path={["group"]} label={t.locations.group} max={80} />
        </div>
        <div className="ad-field-row">
          <TextField path={["city"]} label={t.locations.city} max={60} />
          <TextField path={["address"]} label={t.locations.address} max={160} />
          <TextField path={["landmark"]} label={t.locations.landmark} max={120} />
        </div>
        <TextField path={["mapUrl"]} label={t.locations.mapUrl} hint={t.locations.mapUrlHint} type="url" wide />
        <PhoneList path={["phones"]} />
        <StringList path={["emails"]} legend={f.emails} itemLabel={f.email} addLabel={t.list.add} />
      </section>
      <section className="ad-card" aria-labelledby="week-title">
        <h2 id="week-title" className="ad-h2">{t.locations.week}</h2>
        <table className="ad-table ad-table-compact ad-week">
          <thead>
            <tr>
              <th scope="col">{t.locations.day}</th>
              <th scope="col">{t.locations.closed}</th>
              <th scope="col">{t.locations.open}</th>
              <th scope="col">{t.locations.close}</th>
            </tr>
          </thead>
          <tbody>{ORDER.map((d) => <WeekRow key={d} d={d} />)}</tbody>
        </table>
        <CheckField path={["showClosedDays"]} label={t.locations.showClosedDays} />
      </section>
      <section className="ad-card">
        <ListField<DateException>
          path={["exceptions"]}
          legend={t.locations.exceptions}
          hint={t.locations.exceptionsHint}
          addLabel={t.locations.addException}
          blank={() => ({ date: "", closed: true, open: null, close: null, note: "" })}
          name={(x, i) => x.date || `${t.locations.date} ${i + 1}`}
          max={120}
          item={(i) => <ExceptionItem i={i} />}
        />
      </section>
      <p className="ad-hint">{t.locations.publicNote}</p>
    </DocForm>
  );
}

/* ───────────────────────── Как да ни намерите ───────────────────────── */

export function VisitEditor(p: Base<unknown>) {
  const v = t.visit;
  return (
    <DocForm {...p}>
      {(["entrance", "parking", "route"] as const).map((id) => (
        <fieldset key={id} className="ad-card ad-fieldset">
          <legend className="ad-h3">{v.notes[id].label}</legend>
          <p className="ad-hint">{v.notes[id].hint}</p>
          <AreaField path={[id, "text"]} label={v.text} rows={2} max={400} />
          <CheckField path={[id, "confirmed"]} label={v.confirmed} />
          <VisitError field={`${id}.text`} />
        </fieldset>
      ))}
      <section className="ad-card">
        <ListField<{ src: string; alt: string }>
          path={["photos"]}
          legend={v.photos}
          hint={v.photosHint}
          addLabel={v.addPhoto}
          blank={() => ({ src: "", alt: "" })}
          name={(x, i) => x.alt || `${v.photo} ${i + 1}`}
          max={MAX_VISIT_PHOTOS}
          item={(i) => <ImageFields path={["photos", i]} />}
        />
        <CheckField path={["photosConfirmed"]} label={v.photosConfirmed} />
        <VisitError field="photosConfirmed" />
      </section>
    </DocForm>
  );
}

function VisitError({ field }: { field: string }) {
  const { errors } = useDoc();
  return errors[field] ? <p className="ad-field-error" role="alert">{errors[field]}</p> : null;
}

/* ───────────────────────── Фирмени факти ───────────────────────── */

export function FactsEditor(p: Base<{ items: { id: keyof typeof factLabel; value: string; unit: string; confirmed: boolean }[]; notes?: { delivery: string } }>) {
  return (
    <DocForm {...p}>
      <div className="ad-facts">
        {p.initial.items.map((item, i) => (
          <fieldset key={item.id} className="ad-card ad-fieldset">
            <legend className="ad-h3">{factLabel[item.id].label}</legend>
            <p className="ad-hint">{factLabel[item.id].hint}</p>
            <div className="ad-field-row">
              <TextField path={["items", i, "value"]} label={t.firm.value} max={24} />
              <TextField path={["items", i, "unit"]} label={t.firm.unit} max={16} />
            </div>
            <FactConfirm i={i} />
          </fieldset>
        ))}
      </div>
      <fieldset className="ad-card ad-fieldset">
        <legend className="ad-h3">{t.firm.notesTitle}</legend>
        <p className="ad-hint">{t.firm.deliveryHint}</p>
        <TextField path={["notes", "delivery"]} label={t.firm.delivery} max={160} />
      </fieldset>
    </DocForm>
  );
}

function FactConfirm({ i }: { i: number }) {
  const { errors } = useDoc();
  const id = (getAt(useDoc().doc, ["items", i, "id"]) as string) ?? "";
  return (
    <>
      <CheckField path={["items", i, "confirmed"]} label={t.firm.confirmed} />
      {errors[`${id}.value`] && <p className="ad-field-error" role="alert">{errors[`${id}.value`]}</p>}
    </>
  );
}

/* ───────────────────────── SEO ───────────────────────── */

export function SeoEditor({ auto, path, ...p }: Base<{ title: string; description: string }> & { auto: { title: string; description: string }; path: string }) {
  return (
    <DocForm {...p}>
      <SeoBody auto={auto} path={path} />
    </DocForm>
  );
}

function SeoBody({ auto, path }: { auto: { title: string; description: string }; path: string }) {
  const { doc } = useDoc();
  const title = (getAt(doc, ["title"]) as string) ?? "";
  const description = (getAt(doc, ["description"]) as string) ?? "";
  return (
    <>
      <TextField path={["title"]} label={t.seo.titleField} hint={`${t.seo.titleHint((title || auto.title).length)} ${t.seo.inheritedValue(auto.title)}`} max={90} wide />
      <AreaField path={["description"]} label={t.seo.descriptionField} hint={`${t.seo.descriptionHint((description || auto.description).length)} ${auto.description ? t.seo.inheritedValue(auto.description) : ""}`} rows={3} max={300} />
      <GooglePreview title={title || auto.title} description={description || auto.description} path={path} />
    </>
  );
}

/* ───────────────────────── Пренасочване ───────────────────────── */

export function RedirectEditor(p: Base<{ from: string; to: string | null; decision: string }>) {
  return (
    <DocForm {...p} publishLabel={t.redirects.publish}>
      <p className="ad-small"><strong>{t.redirects.from}:</strong> <span className="ad-code">{p.initial.from}</span></p>
      <TextField path={["to"]} label={t.redirects.to} hint={t.redirects.toHint} wide placeholder="/podove/laminat" />
      <AreaField path={["decision"]} label={t.redirects.decision} rows={2} max={300} />
    </DocForm>
  );
}
