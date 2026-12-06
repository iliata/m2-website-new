"use client";
/**
 * Полетата на запитването и изпращането към /api/zapitvane (Фаза 4, решение 9).
 * Ползва се от страницата на продукта и от „Моята стая“. Без ключовете (docs/ACCOUNTS.md) е „Демо“.
 */
import { useState, type FormEvent } from "react";
import { inquiryText as t, MAX_INQUIRY_PICTURES } from "@/content/my-room";
import { site } from "@/content/site";
import { shownCode } from "@/lib/catalog/presentation";

export interface FormProduct {
  name: string;
  code?: string;
  href?: string;
}

type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "demo" } | { kind: "error"; message: string };

export function InquiryFields({
  products,
  live,
  pictures = [],
  attachByDefault = false,
  pro = false,
  askArea = true,
}: {
  products: FormProduct[];
  live: boolean;
  /** картинки от „Моята стая“; прикачат се само с отметка (решение 10) */
  pictures?: string[];
  attachByDefault?: boolean;
  pro?: boolean;
  /** „Квадратура, м²“ само за продукти на квадратен метър (soldByArea в lib/catalog/presentation.ts) */
  askArea?: boolean;
}) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const email = pro ? site.inquiryEmail.pro : site.inquiryEmail.default;
  const attachments = pictures.slice(0, MAX_INQUIRY_PICTURES);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    if (!get("phone") && !get("email")) return setState({ kind: "error", message: t.errors.contact });
    setState({ kind: "sending" });
    try {
      const r = await fetch("/api/zapitvane", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: get("name"),
          phone: get("phone"),
          email: get("email"),
          area: get("area"),
          message: get("message"),
          products,
          pictures: fd.get("attach") === "on" ? attachments : [],
          pro,
          page: window.location.pathname + window.location.search,
          website: get("website"),
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; demo?: boolean; error?: keyof typeof t.errors };
      if (j.ok) return setState({ kind: j.demo ? "demo" : "sent" });
      const known = j.error && j.error in t.errors ? t.errors[j.error] : null;
      setState({ kind: "error", message: known ?? `${t.error} ${site.phone.display}.` });
    } catch {
      setState({ kind: "error", message: `${t.error} ${site.phone.display}.` });
    }
  }

  if (state.kind === "sent")
    return (
      <div role="status" className="flex flex-col gap-2">
        <p className="text-card font-medium">{t.sent.title}</p>
        <p className="text-fg-secondary">{t.sent.text}</p>
      </div>
    );

  return (
    <form className="grid grid-cols-2 gap-4 max-sm:grid-cols-1" onSubmit={submit} noValidate data-bar-hide>
      {/* скритото поле срещу роботи (преглед В8); името съвпада с HONEYPOT в lib/inquiry.ts */}
      <div aria-hidden="true" className="sr-only">
        <label>
          {t.honeypot}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      {!live && (
        <p className="col-span-full text-small text-fg-secondary">
          <span className="tag static mr-2 inline-block bg-wine">{t.demo.tag}</span>
          {t.demo.text}{" "}
          <a className="font-medium hover:text-wine" href={`mailto:${email}`}>
            {email}
          </a>
          .
        </p>
      )}
      {products.length > 0 && (
        <div className="col-span-full flex flex-col gap-1.5 text-chip">
          <span>{products.length === 1 ? t.product : t.products}</span>
          <ul className="field flex flex-col gap-1">
            {products.map((p) => (
              <li key={`${p.name}-${p.code}`}>
                {p.name}
                {/* вътрешният номер стига до нас в писмото, но не се показва на посетителя */}
                {shownCode(p.code) && <span className="text-fg-secondary"> ({shownCode(p.code)})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="flex flex-col gap-1.5 text-chip">
        {t.name}
        <input className="field" name="name" autoComplete="name" />
      </label>
      <label className="flex flex-col gap-1.5 text-chip">
        {t.phone}
        <input className="field" name="phone" type="tel" autoComplete="tel" />
      </label>
      <label className={`flex flex-col gap-1.5 text-chip${askArea ? "" : " col-span-full"}`}>
        {t.email}
        <input className="field" name="email" type="email" autoComplete="email" />
      </label>
      {askArea && (
        <label className="flex flex-col gap-1.5 text-chip">
          {t.area}
          <input className="field" name="area" inputMode="decimal" />
        </label>
      )}
      <label className="col-span-full flex flex-col gap-1.5 text-chip">
        {t.message}
        <textarea className="field min-h-28" name="message" rows={3} />
      </label>
      {pictures.length > 0 && (
        <label className="col-span-full flex items-start gap-3 text-chip">
          <input type="checkbox" name="attach" defaultChecked={attachByDefault} className="mt-1 size-icon-xs flex-none accent-wine" />
          <span>
            {t.attach} ({attachments.length})<span className="block text-small text-fg-secondary">{t.attachHint}</span>
            {pictures.length > attachments.length && <span className="block text-small text-fg-secondary">Ще се прикачат {attachments.length} от най-скоро запазените снимки.</span>}
          </span>
        </label>
      )}
      <p className="col-span-full text-small text-fg-secondary">
        {t.contactHint} {t.consent}
      </p>
      {(state.kind === "error" || state.kind === "demo") && (
        <p role="alert" className="col-span-full text-chip font-medium text-wine">
          {state.kind === "demo" ? (
            <>
              {t.demo.done}{" "}
              <a className="underline" href={`mailto:${email}`}>
                {email}
              </a>
              .
            </>
          ) : (
            state.message
          )}
        </p>
      )}
      <button type="submit" className="btn btn-p col-span-full justify-self-start max-sm:w-full" disabled={state.kind === "sending"}>
        {state.kind === "sending" ? t.sending : t.submit}
      </button>
    </form>
  );
}
