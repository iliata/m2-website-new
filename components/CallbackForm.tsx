"use client";
/**
 * „Обадете ми се“: най-кратката заявка (име, телефон, съгласие; по желание удобно време). Отива към същия адрес
 * като другите форми (/api/zapitvane) с източник `callback` и става едно запитване със свой номер. Стои на
 * „Контакти“ и до формата за запитване на страницата на продукт (ADMIN_PLAN.md, решение 7).
 * Нищо не се праща навън: без ключовете записът остава само в хранилището за разработка („Демо“).
 */
import { useId, useRef, useState, type FormEvent } from "react";
import type { FormProduct } from "@/components/InquiryFields";
import { InquiryReceipt } from "@/components/InquiryReceipt";
import { callbackText as t, callbackTimeLabel, inquiryConsent, inquiryFieldErrors, inquiryStates } from "@/content/inquiry";
import { inquiryText } from "@/content/my-room";
import { site } from "@/content/site";
import { callbackTimes } from "@/lib/inquiries/types";

type FieldMessages = Partial<Record<string, string>>;
type State = { kind: "idle" } | { kind: "sending" } | { kind: "done"; number?: string; demo: boolean } | { kind: "error"; message: string; fields?: FieldMessages };

/** Ключът срещу повторно изпращане: един за формата, същият при втори опит */
const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;

const fieldMessages = (fields: Record<string, string>): FieldMessages =>
  Object.fromEntries(Object.entries(fields).flatMap(([field, code]) => (inquiryFieldErrors[`${field}.${code}`] ? [[field, inquiryFieldErrors[`${field}.${code}`]]] : [])));

export function CallbackForm({ product, pro = false }: { /** продуктът, от чиято страница е заявката */ product?: FormProduct; pro?: boolean }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const uid = useId();
  const key = useRef<string | null>(null);
  const errors = state.kind === "error" ? (state.fields ?? {}) : {};
  const fieldError = (field: string) =>
    errors[field] && (
      <span id={`${uid}-${field}`} className="text-small font-medium text-wine">
        {errors[field]}
      </span>
    );
  const invalid = (field: string) => (errors[field] ? { "aria-invalid": true, "aria-describedby": `${uid}-${field}` } : {});

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    const missing: Record<string, string> = {};
    if (!get("name")) missing.name = "required";
    if (!get("phone")) missing.phone = "required";
    if (fd.get("consent") !== "on") missing.consent = "required";
    if (Object.keys(missing).length) return setState({ kind: "error", message: inquiryStates.fix, fields: fieldMessages(missing) });
    key.current ??= newKey();
    setState({ kind: "sending" });
    try {
      const r = await fetch("/api/zapitvane", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "callback",
          name: get("name"),
          phone: get("phone"),
          preferredTime: get("preferredTime"),
          products: product ? [product] : [],
          consent: true,
          idempotencyKey: key.current,
          pro,
          page: window.location.pathname + window.location.search,
          website: get("website"),
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; demo?: boolean; number?: string; error?: string; fields?: Record<string, string> };
      if (j.ok) return setState({ kind: "done", number: j.number, demo: !!j.demo });
      if (j.error === "rate") return setState({ kind: "error", message: `${inquiryStates.rate} ${site.phone.display}.` });
      const fields = j.fields ? fieldMessages(j.fields) : {};
      setState({ kind: "error", message: Object.keys(fields).length ? inquiryStates.fix : `${t.error} ${site.phone.display}.`, fields });
    } catch {
      setState({ kind: "error", message: `${t.error} ${site.phone.display}.` });
    }
  }

  if (state.kind === "done")
    return (
      <div role="status" className="flex flex-col gap-2" data-callback-done>
        <p className="text-card font-medium">{t.done}</p>
        <InquiryReceipt number={state.number} />
        <p className="text-fg-secondary">{t.doneText}</p>
        {state.demo && (
          <p className="text-small text-fg-secondary">
            <span className="tag static mr-2 inline-block bg-wine">{inquiryText.demo.tag}</span>
            {t.demo}
          </p>
        )}
      </div>
    );

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate data-bar-hide data-callback-form>
      {/* скритото поле срещу роботи: същото като в другите форми */}
      <div aria-hidden="true" className="sr-only">
        <label>
          {inquiryText.honeypot}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      {product && (
        <p className="text-small text-fg-secondary">
          {t.about} <span className="text-fg">{product.name}</span>
        </p>
      )}
      <label className="flex flex-col gap-1.5 text-chip">
        {t.name}
        <input className="field" name="name" autoComplete="name" required {...invalid("name")} />
        {fieldError("name")}
      </label>
      <label className="flex flex-col gap-1.5 text-chip">
        {t.phone}
        <input className="field" name="phone" type="tel" autoComplete="tel" required {...invalid("phone")} />
        {fieldError("phone")}
      </label>
      <label className="flex flex-col gap-1.5 text-chip">
        {t.time}
        <select className="field" name="preferredTime" defaultValue="">
          <option value="">{t.timeAny}</option>
          {callbackTimes.map((v) => (
            <option key={v} value={v}>
              {callbackTimeLabel[v]}
            </option>
          ))}
        </select>
        <span className="text-small text-fg-secondary">{t.timeHint}</span>
      </label>
      {/* съгласието: същият ВРЕМЕНЕН текст като в другите форми (content/inquiry.ts) */}
      <div className="flex flex-col gap-1.5 text-chip">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="consent" required className="mt-1 size-icon-xs flex-none accent-wine" {...invalid("consent")} />
          <span>
            {inquiryConsent.label}
            <span className="block text-small text-fg-secondary">
              {t.consent}{" "}
              <a className="underline hover:text-wine" href={inquiryConsent.policy.href}>
                {inquiryConsent.policy.label}
              </a>
            </span>
          </span>
        </label>
        {fieldError("consent")}
      </div>
      {state.kind === "error" && (
        <p role="alert" className="text-chip font-medium text-wine">
          {state.message}
        </p>
      )}
      <button type="submit" className="btn btn-p self-start max-sm:w-full" disabled={state.kind === "sending"}>
        {state.kind === "sending" ? t.sending : t.submit}
      </button>
    </form>
  );
}
