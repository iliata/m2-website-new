"use client";

/**
 * Формата за вътрешна бележка по запитване. Бележките са само за панела: клиентът и агентът не ги получават.
 * Проверката (право, дължина) е на сървъра (lib/admin/site-inquiries/change.ts); тук само се показват грешките.
 */
import { startTransition, useActionState, useId, type FormEvent } from "react";
import { agentAdminText } from "@/content/admin-agent";
import { addSiteInquiryNote } from "@/lib/admin/site-inquiries/actions";
import { siteIdle } from "@/lib/admin/site-inquiries/action-state";

const d = agentAdminText.detail;

export function SiteNoteForm({ inquiryId }: { inquiryId: string }) {
  const [state, action, pending] = useActionState(addSiteInquiryNote, siteIdle);
  const id = useId();
  const error = state.errors?.note;

  // без автоматичното изчистване на формата след изпращане: при грешка написаното остава
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const data = new FormData(ev.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={onSubmit} className="ad-form" noValidate data-note-form>
      <input type="hidden" name="id" value={inquiryId} />
      <div className="ad-field">
        <label htmlFor={`${id}-text`} className="ad-label">{d.noteLabel}</label>
        {/* след успешен запис полето се прави наново и остава празно */}
        <textarea
          key={state.status === "ok" ? state.at : "note"}
          id={`${id}-text`}
          name="text"
          className="ad-textarea"
          rows={3}
          maxLength={2000}
          aria-describedby={`${id}-text-h${error ? ` ${id}-text-e` : ""}`}
          {...(error ? { "aria-invalid": true } : {})}
        />
        <p id={`${id}-text-h`} className="ad-hint">{d.noteHint}</p>
        {error && <p id={`${id}-text-e`} className="ad-field-error">{error}</p>}
      </div>
      <button type="submit" className="ad-btn" disabled={pending}>
        {d.noteSave}
      </button>
      {state.status === "error" && state.message && (
        <p role="alert" className="ad-field-error">{state.message}</p>
      )}
      {state.status === "ok" && (
        <p role="status" className="ad-saved">{state.message}</p>
      )}
    </form>
  );
}
