"use client";

/**
 * Общата форма за записите на съдържанието: държи записа в паметта, праща го като JSON (скрито поле `doc`) и
 * показва грешките до полетата по пътя им („sections.2.title“). Проверката е на сървъра (lib/admin/content/validate.ts).
 * Бутоните: „Запази черновата“ и „Публикувай“ (само ако ролята има право; иначе бележка, че публикува собственикът).
 */
import { useRouter } from "next/navigation";
import { createContext, startTransition, useActionState, useContext, useId, useState, type FormEvent, type ReactNode } from "react";
import { contentAdminText as t } from "@/content/admin-content";
import { idleContent, type ContentActionState } from "@/lib/admin/content/action-state";
import { saveContent } from "@/lib/admin/content/actions";

type Action = (prev: ContentActionState, form: FormData) => Promise<ContentActionState>;
type Path = (string | number)[];

interface DocCtx {
  doc: unknown;
  set: (path: Path, value: unknown) => void;
  errors: Record<string, string>;
  disabled: boolean;
}

const Ctx = createContext<DocCtx>({ doc: null, set: () => {}, errors: {}, disabled: true });
export const useDoc = () => useContext(Ctx);

export function getAt(doc: unknown, path: Path): unknown {
  let at = doc;
  for (const p of path) at = at && typeof at === "object" ? (at as Record<string | number, unknown>)[p] : undefined;
  return at;
}

function setAt(doc: unknown, path: Path, value: unknown): unknown {
  if (!path.length) return value;
  const [head, ...rest] = path;
  const base = Array.isArray(doc) ? [...doc] : { ...((doc as object) ?? {}) };
  (base as Record<string | number, unknown>)[head] = setAt((base as Record<string | number, unknown>)[head], rest, value);
  return base;
}

export function useContentAction(action: Action) {
  const [state, run, pending] = useActionState(action, idleContent);
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const submitter = (ev.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    startTransition(() => run(new FormData(ev.currentTarget, submitter)));
  };
  return [state, onSubmit, pending] as const;
}

export function Outcome({ state }: { state: ContentActionState }) {
  const router = useRouter();
  if (state.status === "error" && state.message)
    return (
      <div role="alert" className={state.conflict ? "ad-conflict" : undefined}>
        <p className="ad-field-error">{state.message}</p>
        {state.conflict && (
          <button type="button" className="ad-btn ad-btn-quiet" onClick={() => router.refresh()}>
            {t.bar.reload}
          </button>
        )}
      </div>
    );
  if (state.status === "ok") return <p role="status" className="ad-saved">{state.message}</p>;
  return null;
}

/**
 * Формата на един запис. `canPublish` идва от сървъра (правата); сървърът пак проверява при изпращане.
 */
export function DocForm({
  recordKey,
  version,
  initial,
  canEdit,
  canPublish,
  children,
  publishLabel,
}: {
  recordKey: string;
  version: number;
  initial: unknown;
  canEdit: boolean;
  canPublish: boolean;
  children: ReactNode;
  publishLabel?: string;
}) {
  const [doc, setDoc] = useState(initial);
  const [state, onSubmit, pending] = useContentAction(saveContent);
  const set = (path: Path, value: unknown) => setDoc((d: unknown) => setAt(d, path, value));
  return (
    <Ctx.Provider value={{ doc, set, errors: state.errors ?? {}, disabled: !canEdit }}>
      <form onSubmit={onSubmit} className="ad-form ad-doc-form" noValidate>
        <input type="hidden" name="kluch" value={recordKey} />
        <input type="hidden" name="versia" value={version} />
        <input type="hidden" name="doc" value={JSON.stringify(doc)} />
        <fieldset className="ad-plain" disabled={!canEdit}>
          {children}
        </fieldset>
        {canEdit ? (
          <div className="ad-form-buttons ad-doc-buttons">
            <button type="submit" name="op" value="draft" className={canPublish ? "ad-btn ad-btn-quiet" : "ad-btn ad-btn-primary"} disabled={pending} aria-busy={pending}>
              {t.bar.save}
            </button>
            {canPublish ? (
              <button type="submit" name="op" value="publish" className="ad-btn ad-btn-primary" disabled={pending} aria-busy={pending}>
                {publishLabel ?? t.bar.publish}
              </button>
            ) : (
              <p className="ad-hint">{t.bar.ownerOnly}</p>
            )}
          </div>
        ) : (
          <p className="ad-muted">{t.readOnly}</p>
        )}
        <Outcome state={state} />
      </form>
    </Ctx.Provider>
  );
}

/* ───────────────────────── Полетата ───────────────────────── */

const key = (path: Path) => path.join(".");

function useField(path: Path) {
  const { doc, set, errors } = useDoc();
  const id = useId();
  const error = errors[key(path)];
  return { id, value: getAt(doc, path), set: (v: unknown) => set(path, v), error, describedBy: (hint?: boolean) => [hint ? `${id}-h` : "", error ? `${id}-e` : ""].filter(Boolean).join(" ") || undefined };
}

function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? <p id={`${id}-e`} className="ad-field-error" role="alert">{error}</p> : null;
}

export function TextField({ path, label, hint, max, type = "text", wide, placeholder }: { path: Path; label: string; hint?: ReactNode; max?: number; type?: "text" | "date" | "time" | "url" | "email" | "tel"; wide?: boolean; placeholder?: string }) {
  const f = useField(path);
  return (
    <div className={wide ? "ad-field ad-field-wide" : "ad-field"}>
      <label htmlFor={f.id} className="ad-label">{label}</label>
      <input id={f.id} type={type} className="ad-input" value={(f.value as string | null) ?? ""} maxLength={max} placeholder={placeholder} onChange={(ev) => f.set(ev.target.value)} aria-invalid={f.error ? true : undefined} aria-describedby={f.describedBy(!!hint)} />
      {hint && <p id={`${f.id}-h`} className="ad-hint">{hint}</p>}
      <FieldError id={f.id} error={f.error} />
    </div>
  );
}

export function AreaField({ path, label, hint, rows = 4, max, code }: { path: Path; label: string; hint?: ReactNode; rows?: number; max?: number; code?: boolean }) {
  const f = useField(path);
  return (
    <div className="ad-field ad-field-wide">
      <label htmlFor={f.id} className="ad-label">{label}</label>
      <textarea id={f.id} rows={rows} className={code ? "ad-input ad-textarea ad-textarea-code" : "ad-input ad-textarea"} value={(f.value as string | null) ?? ""} maxLength={max} onChange={(ev) => f.set(ev.target.value)} aria-invalid={f.error ? true : undefined} aria-describedby={f.describedBy(!!hint)} />
      {hint && <p id={`${f.id}-h`} className="ad-hint">{hint}</p>}
      <FieldError id={f.id} error={f.error} />
    </div>
  );
}

/** Заглавие на няколко реда: в полето всеки ред е отделен ред */
export function LinesField({ path, label, hint, rows = 2 }: { path: Path; label: string; hint?: ReactNode; rows?: number }) {
  const f = useField(path);
  const value = Array.isArray(f.value) ? (f.value as string[]).join("\n") : "";
  return (
    <div className="ad-field ad-field-wide">
      <label htmlFor={f.id} className="ad-label">{label}</label>
      <textarea id={f.id} rows={rows} className="ad-input ad-textarea" value={value} onChange={(ev) => f.set(ev.target.value.split("\n"))} aria-invalid={f.error ? true : undefined} aria-describedby={`${f.id}-h${f.error ? ` ${f.id}-e` : ""}`} />
      <p id={`${f.id}-h`} className="ad-hint">{hint ?? t.list.lines}</p>
      <FieldError id={f.id} error={f.error} />
    </div>
  );
}

export function CheckField({ path, label, hint }: { path: Path; label: string; hint?: ReactNode }) {
  const f = useField(path);
  return (
    <div className="ad-field">
      <label className="ad-radio">
        <input type="checkbox" checked={f.value === true} onChange={(ev) => f.set(ev.target.checked)} aria-describedby={f.describedBy(!!hint)} /> {label}
      </label>
      {hint && <p id={`${f.id}-h`} className="ad-hint">{hint}</p>}
      <FieldError id={f.id} error={f.error} />
    </div>
  );
}

export function SelectField({ path, label, options, hint }: { path: Path; label: string; options: { value: string; label: string }[]; hint?: ReactNode }) {
  const f = useField(path);
  return (
    <div className="ad-field">
      <label htmlFor={f.id} className="ad-label">{label}</label>
      <select id={f.id} className="ad-select" value={(f.value as string) ?? ""} onChange={(ev) => f.set(ev.target.value)} aria-describedby={f.describedBy(!!hint)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {hint && <p id={`${f.id}-h`} className="ad-hint">{hint}</p>}
      <FieldError id={f.id} error={f.error} />
    </div>
  );
}

/** Връзка към страница от сайта: текст на бутона и адрес */
export function LinkFields({ path, labelText }: { path: Path; labelText?: string }) {
  return (
    <div className="ad-field-row">
      <TextField path={[...path, "label"]} label={labelText ?? t.fields.linkLabel} max={60} />
      <TextField path={[...path, "href"]} label={t.fields.linkHref} hint={t.fields.linkHrefHint} placeholder="/shourum" />
    </div>
  );
}

export function ImageFields({ path }: { path: Path }) {
  return (
    <div className="ad-field-row">
      <TextField path={[...path, "src"]} label={t.fields.imageSrc} hint={t.fields.imageSrcHint} placeholder="/img/…" />
      <TextField path={[...path, "alt"]} label={t.fields.imageAlt} max={200} />
    </div>
  );
}

/**
 * Списък с добавяне, махане и подредба (части, въпроси, телефони, изключения). `name` дава името на елемента за
 * бутоните („Премести „…“ нагоре“).
 */
export function ListField<T>({ path, legend, item, blank, addLabel, name, hint, max = 60 }: { path: Path; legend: string; item: (i: number, value: T) => ReactNode; blank: () => T; addLabel: string; name: (value: T, i: number) => string; hint?: ReactNode; max?: number }) {
  const { doc, set, errors, disabled } = useDoc();
  const list = (getAt(doc, path) as T[] | undefined) ?? [];
  const move = (from: number, to: number) => {
    const next = [...list];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    set(path, next);
  };
  const listError = errors[key(path)];
  return (
    <fieldset className="ad-field ad-fieldset ad-list-field">
      <legend className="ad-label">{legend}</legend>
      {hint && <p className="ad-hint">{hint}</p>}
      {list.length === 0 && <p className="ad-muted">{t.list.empty}</p>}
      <ol className="ad-list-items">
        {list.map((value, i) => (
          <li key={i} className="ad-list-item">
            <div className="ad-list-body">{item(i, value)}</div>
            {!disabled && (
              <div className="ad-list-tools">
                <button type="button" className="ad-btn ad-btn-quiet ad-btn-small" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={t.list.moveUp(name(value, i))}>{t.list.up}</button>
                <button type="button" className="ad-btn ad-btn-quiet ad-btn-small" disabled={i === list.length - 1} onClick={() => move(i, i + 1)} aria-label={t.list.moveDown(name(value, i))}>{t.list.down}</button>
                <button type="button" className="ad-link-btn" onClick={() => set(path, list.filter((_, k) => k !== i))} aria-label={t.list.removeOne(name(value, i))}>{t.list.remove}</button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {listError && <p className="ad-field-error" role="alert">{listError}</p>}
      {!disabled && list.length < max && (
        <button type="button" className="ad-btn ad-btn-quiet" onClick={() => set(path, [...list, blank()])}>{addLabel}</button>
      )}
    </fieldset>
  );
}

/** Списък от текстове (имейли) */
export function StringList({ path, legend, itemLabel, addLabel }: { path: Path; legend: string; itemLabel: string; addLabel: string }) {
  return <ListField<string> path={path} legend={legend} addLabel={addLabel} blank={() => ""} name={(v, i) => v || `${itemLabel} ${i + 1}`} max={6} item={(i) => <TextField path={[...path, i]} label={`${itemLabel} ${i + 1}`} type="email" />} />;
}

export function PhoneList({ path }: { path: Path }) {
  return (
    <ListField<{ display: string; person: string | null }>
      path={path}
      legend={t.fields.phones}
      addLabel={t.list.add}
      blank={() => ({ href: "", display: "", person: null }) as never}
      name={(v, i) => v.display || `${t.fields.phone} ${i + 1}`}
      max={8}
      item={(i) => (
        <div className="ad-field-row">
          <TextField path={[...path, i, "display"]} label={t.fields.phone} type="tel" />
          <TextField path={[...path, i, "person"]} label={t.fields.person} />
        </div>
      )}
    />
  );
}
