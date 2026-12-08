"use client";

/**
 * Формата за ръчна смяна на статуса на запитване от сайта. Показва само позволените следващи статуси; проверката
 * е на сървъра (lib/admin/site-inquiries/change.ts), тук само се показват грешките до полетата.
 */
import { startTransition, useActionState, useId, useState, type FormEvent } from "react";
import { agentAdminText, siteStatusLabel } from "@/content/admin-agent";
import { changeSiteInquiryStatus } from "@/lib/admin/site-inquiries/actions";
import { siteIdle } from "@/lib/admin/site-inquiries/action-state";
import type { InquiryStatus } from "@/lib/inquiries/types";

const d = agentAdminText.detail;
const offerStatuses: readonly InquiryStatus[] = ["offer_created", "converted", "closed"];

export function SiteStatusForm({ inquiryId, options, hasOffer }: { inquiryId: string; options: readonly InquiryStatus[]; hasOffer: boolean }) {
  const [state, action, pending] = useActionState(changeSiteInquiryStatus, siteIdle);
  const [chosen, setTo] = useState<InquiryStatus | "">("");
  // след запис позволените статуси са други: старият избор не важи
  const to = chosen !== "" && options.includes(chosen) ? chosen : "";
  const id = useId();
  const err = state.errors ?? {};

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
        <label htmlFor={`${id}-to`} className="ad-label">{d.newStatus}</label>
        <select
          id={`${id}-to`}
          name="to"
          className="ad-select"
          value={to}
          onChange={(ev) => setTo(ev.target.value as InquiryStatus)}
          {...(err.status ? { "aria-invalid": true, "aria-describedby": `${id}-to-e` } : {})}
        >
          <option value="">{d.choose}</option>
          {options.map((s) => (
            <option key={s} value={s}>{siteStatusLabel[s]}</option>
          ))}
        </select>
        {err.status && <p id={`${id}-to-e`} className="ad-field-error">{err.status}</p>}
      </div>

      {to !== "" && offerStatuses.includes(to) && !hasOffer && (
        <div className="ad-field">
          <label htmlFor={`${id}-offer`} className="ad-label">{d.offerNumber}</label>
          <input
            id={`${id}-offer`}
            name="offer"
            className="ad-input"
            maxLength={64}
            autoComplete="off"
            aria-describedby={`${id}-offer-h${err.offer ? ` ${id}-offer-e` : ""}`}
            {...(err.offer ? { "aria-invalid": true } : {})}
          />
          <p id={`${id}-offer-h`} className="ad-hint">{d.offerHint}</p>
          {err.offer && <p id={`${id}-offer-e`} className="ad-field-error">{err.offer}</p>}
        </div>
      )}

      <button type="submit" className="ad-btn ad-btn-primary" disabled={pending}>
        {d.save}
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
