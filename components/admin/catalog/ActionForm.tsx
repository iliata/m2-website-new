"use client";

/**
 * Обща форма за действията на каталога. Проверката е на сървъра; тук се показват грешките до полетата, конфликтът
 * с друг служител и потвърждението. Изпраща се без автоматичното изчистване на React 19, за да остане написаното
 * при грешка (както във формите на запитването).
 */
import { useRouter } from "next/navigation";
import { createContext, startTransition, useActionState, useContext, type FormEvent, type ReactNode } from "react";
import { catalogAdminText as t } from "@/content/admin-catalog";
import { idleCatalog, type CatalogActionState } from "@/lib/admin/catalog/action-state";

type Action = (prev: CatalogActionState, form: FormData) => Promise<CatalogActionState>;

const Ctx = createContext<{ state: CatalogActionState; pending: boolean }>({ state: idleCatalog, pending: false });

export function useCatalogAction(action: Action) {
  const [state, run, pending] = useActionState(action, idleCatalog);
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const submitter = (ev.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const data = new FormData(ev.currentTarget, submitter);
    startTransition(() => run(data));
  };
  return [state, onSubmit, pending] as const;
}

export function ActionForm({ action, className, children, quiet }: { action: Action; className?: string; children: ReactNode; quiet?: boolean }) {
  const [state, onSubmit, pending] = useCatalogAction(action);
  return (
    <Ctx.Provider value={{ state, pending }}>
      <form onSubmit={onSubmit} className={className ?? "ad-form"} noValidate>
        {children}
        {!quiet && <Outcome state={state} />}
      </form>
    </Ctx.Provider>
  );
}

/** Грешката на едно поле, до него. `id` се сочи от полето с aria-describedby. */
export function Err({ name, id }: { name: string; id?: string }) {
  const { state } = useContext(Ctx);
  const text = state.errors?.[name];
  if (!text) return null;
  return (
    <p id={id ?? `e-${name}`} className="ad-field-error" role="alert">
      {text}
    </p>
  );
}

export function Submit({ children, kind = "primary", name, value }: { children: ReactNode; kind?: "primary" | "quiet" | "link"; name?: string; value?: string }) {
  const { pending } = useContext(Ctx);
  const cls = kind === "link" ? "ad-link-btn" : `ad-btn ${kind === "primary" ? "ad-btn-primary" : "ad-btn-quiet"}`;
  return (
    <button type="submit" className={cls} disabled={pending} aria-busy={pending} name={name} value={value}>
      {children}
    </button>
  );
}

export function Outcome({ state }: { state: CatalogActionState }) {
  const router = useRouter();
  if (state.conflict)
    return (
      <div className="ad-conflict" role="alert">
        <p>{state.message}</p>
        <dl>
          <dt>{t.errors.conflictMine}</dt>
          <dd>{state.conflict.mine}</dd>
          <dt>{t.errors.conflictNow}</dt>
          <dd>{state.conflict.now}</dd>
        </dl>
        <button type="button" className="ad-btn ad-btn-quiet" onClick={() => router.refresh()}>
          {t.errors.conflictReload}
        </button>
      </div>
    );
  if (state.status === "error" && state.message)
    return (
      <p role="alert" className="ad-field-error">
        {state.message}
      </p>
    );
  if (state.status === "ok")
    return (
      <p role="status" className="ad-saved">
        {state.message}
      </p>
    );
  return null;
}
