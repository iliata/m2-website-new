"use client";

/**
 * „Поеми“ и смяната на отговорника на запитване. Проверката е на сървъра (lib/admin/site-inquiries/change.ts): само
 * едно поемане успява, отговорник може да е само активен служител, който работи по запитвания. Тук се показват
 * само отговорът и грешките.
 */
import { startTransition, useActionState, useId, type FormEvent } from "react";
import { agentAdminText } from "@/content/admin-agent";
import { changeSiteInquiryAssignee, claimSiteInquiry } from "@/lib/admin/site-inquiries/actions";
import { siteIdle } from "@/lib/admin/site-inquiries/action-state";

const d = agentAdminText.detail;

/** Бутонът „Поеми“: в списъка (compact) и в картата на запитването */
export function SiteClaimButton({ inquiryId, label, compact }: { inquiryId: string; label?: string; compact?: boolean }) {
  const [state, action, pending] = useActionState(claimSiteInquiry, siteIdle);
  return (
    <form action={action} className="ad-claim">
      <input type="hidden" name="id" value={inquiryId} />
      <button type="submit" className={compact ? "ad-btn ad-btn-small" : "ad-btn ad-btn-primary ad-btn-wide"} disabled={pending} aria-label={label}>
        {d.claim}
      </button>
      {state.status === "error" && state.message && (
        <p role="alert" className="ad-field-error">{state.message}</p>
      )}
      {state.status === "ok" && !compact && (
        <p role="status" className="ad-saved">{state.message}</p>
      )}
    </form>
  );
}

/** Избор на отговорник: служителите, които работят по запитвания, или „Без отговорник“ */
export function SiteAssigneeForm({ inquiryId, current, workers }: { inquiryId: string; current: string | null; workers: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(changeSiteInquiryAssignee, siteIdle);
  const id = useId();
  const err = state.errors?.assignee;

  // без автоматичното изчистване на формата след изпращане: при грешка избраното остава
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const data = new FormData(ev.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={onSubmit} className="ad-form" noValidate>
      <input type="hidden" name="id" value={inquiryId} />
      <div className="ad-field">
        <label htmlFor={`${id}-who`} className="ad-label">{d.giveTo}</label>
        <select
          id={`${id}-who`}
          name="assigneeId"
          className="ad-select"
          defaultValue={current ?? ""}
          key={current ?? "none"}
          {...(err ? { "aria-invalid": true, "aria-describedby": `${id}-who-e` } : {})}
        >
          <option value="">{d.noOne}</option>
          {workers.map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
        {err && <p id={`${id}-who-e`} className="ad-field-error">{err}</p>}
      </div>
      <button type="submit" className="ad-btn ad-btn-quiet" disabled={pending}>
        {d.saveAssignee}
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
