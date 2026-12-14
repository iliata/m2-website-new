"use client";
/**
 * Полетата на запитването и изпращането към /api/zapitvane (Фаза 4, решение 9).
 * Ползва се от страницата на продукта и от „Моята стая“. Без ключовете (docs/ACCOUNTS.md) е „Демо“.
 */
import { useId, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { InquiryReceipt } from "@/components/InquiryReceipt";
import { inquiryConsent, inquiryFieldErrors, inquiryStates } from "@/content/inquiry";
import { inquiryText as t, MAX_INQUIRY_PICTURES } from "@/content/my-room";
import { site } from "@/content/site";
import { shownCode } from "@/lib/catalog/presentation";

export interface FormProduct {
  name: string;
  code?: string;
  href?: string;
  /** id на варианта (item-187): запазените със сърце продукти нямат код, сървърът го намира по id */
  variantId?: string;
  /** за продукт от визуализатора: върху какво е сложен */
  surface?: string;
  /** за продукт от „Моят проект“: id на стаята (content/rooms.ts) и името ѝ за списъка във формата */
  room?: string;
  roomLabel?: string;
  /** врата от конфигуратора: текстът на конфигурацията; сървърът я чете наново срещу данните (lib/doors/inquiry.ts) */
  config?: string;
}

/** Откъде е запитването: стойностите от lib/inquiries/types.ts (`InquirySource`) */
export type FormSource = "product" | "visualizer_room" | "my_room" | "general" | "project" | "sample_check" | "door_config";

/** Препратката към стаята от визуализатора (стаята стои в браузъра на посетителя) */
export interface FormRoom {
  savedRoomId: string;
  roomId?: string;
  roomLabel: string;
}

/** Грешките по полета: поле → текст за човек */
type FieldMessages = Partial<Record<string, string>>;
type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent"; number?: string } | { kind: "demo"; number?: string } | { kind: "error"; message: string; fields?: FieldMessages };

/** Ключът срещу повторно изпращане: един за формата, същият при втори опит */
const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;

/** днешният ден в браузъра (ГГГГ-ММ-ДД) за най-ранната дата в календара; сървърът проверява по софийско време */
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** денят не се променя отвън: абонаментът е празен; сървърът няма ден */
const noSubscribe = () => () => {};
const noDay = () => undefined;

const fieldMessages = (fields: Record<string, string>): FieldMessages =>
  Object.fromEntries(Object.entries(fields).flatMap(([field, code]) => (inquiryFieldErrors[`${field}.${code}`] ? [[field, inquiryFieldErrors[`${field}.${code}`]]] : [])));

export function InquiryFields({
  products,
  live,
  source,
  room,
  pictures = [],
  attachByDefault = false,
  pro = false,
  askArea = true,
  defaultMessage,
}: {
  /** готов текст в съобщението („Поискайте цена“); клиентът може да го смени */
  defaultMessage?: string;
  products: FormProduct[];
  live: boolean;
  source: FormSource;
  /** само за запитване от стая във визуализатора */
  room?: FormRoom;
  /** картинки от „Моята стая“; прикачат се само с отметка (решение 10) */
  pictures?: string[];
  attachByDefault?: boolean;
  pro?: boolean;
  /** „Квадратура, м²“ само за продукти на квадратен метър (soldByArea в lib/catalog/presentation.ts) */
  askArea?: boolean;
}) {
  // „Проверете мостра преди посещение“: вместо квадратурата се пита за деня на посещението
  const sample = source === "sample_check";
  const showArea = askArea && !sample;
  // най-ранният ден в календара се смята в браузъра: страницата е готова отпреди (статична) и денят ѝ е стар
  // на сървъра няма ден (undefined), в браузъра е днешният; без setState в ефект
  const today = useSyncExternalStore(noSubscribe, todayIso, noDay);
  const minDay = sample ? today : undefined;
  const [state, setState] = useState<State>({ kind: "idle" });
  const email = pro ? site.inquiryEmail.pro : site.inquiryEmail.default;
  const attachments = pictures.slice(0, MAX_INQUIRY_PICTURES);
  const uid = useId();
  const key = useRef<string | null>(null);
  const errors = state.kind === "error" ? (state.fields ?? {}) : {};
  /** текстът на грешката под полето; полето сочи към него с aria-describedby */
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
    if (!get("phone") && !get("email")) missing.contact = "required";
    if (fd.get("consent") !== "on") missing.consent = "required";
    if (Object.keys(missing).length) return setState({ kind: "error", message: missing.contact ? t.errors.contact : inquiryStates.fix, fields: fieldMessages(missing) });
    key.current ??= newKey();
    setState({ kind: "sending" });
    try {
      const r = await fetch("/api/zapitvane", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: get("name"),
          phone: get("phone"),
          email: get("email"),
          area: showArea ? get("area") : "",
          ...(sample ? { visitDate: get("visitDate") } : {}),
          message: get("message"),
          // името на стаята е само за показване: към сървъра отива id-то ѝ
          products: products.map(({ name, code, href, variantId, surface, room, config }) => ({ name, code, href, variantId, surface, room, config })),
          pictures: fd.get("attach") === "on" ? attachments : [],
          source,
          ...(room ? { visualizer: room } : {}),
          consent: fd.get("consent") === "on",
          idempotencyKey: key.current,
          pro,
          page: window.location.pathname + window.location.search,
          website: get("website"),
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; demo?: boolean; number?: string; error?: string; fields?: Record<string, string> };
      if (j.ok) return setState({ kind: j.demo ? "demo" : "sent", number: j.number });
      if (j.error === "rate") return setState({ kind: "error", message: `${inquiryStates.rate} ${site.phone.display}.` });
      const fields = j.fields ? fieldMessages(j.fields) : {};
      const known = j.error && j.error in t.errors ? t.errors[j.error as keyof typeof t.errors] : null;
      setState({ kind: "error", message: known ?? (Object.keys(fields).length ? inquiryStates.fix : `${t.error} ${site.phone.display}.`), fields });
    } catch {
      setState({ kind: "error", message: `${t.error} ${site.phone.display}.` });
    }
  }

  const sent = sample ? t.sample.sent : t.sent;
  if (state.kind === "sent")
    return (
      <div role="status" className="flex flex-col gap-2" data-sample-done={sample || undefined}>
        <p className="text-card font-medium">{sent.title}</p>
        <InquiryReceipt number={state.number} />
        <p className="text-fg-secondary">{sent.text}</p>
      </div>
    );

  return (
    <form className="grid grid-cols-2 gap-4 max-sm:grid-cols-1" onSubmit={submit} noValidate data-bar-hide data-sample-form={sample || undefined}>
      {/* скритото поле срещу роботи (преглед В8); името съвпада с HONEYPOT_FIELD в lib/inquiries/validate.ts */}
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
                {p.roomLabel && <span className="text-fg-secondary">{p.roomLabel}: </span>}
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
        <input className="field" name="name" autoComplete="name" {...invalid("name")} />
        {fieldError("name")}
      </label>
      <label className="flex flex-col gap-1.5 text-chip">
        {t.phone}
        <input className="field" name="phone" type="tel" autoComplete="tel" {...invalid("phone")} />
        {fieldError("phone")}
      </label>
      <label className={`flex flex-col gap-1.5 text-chip${showArea || sample ? "" : " col-span-full"}`}>
        {t.email}
        <input className="field" name="email" type="email" autoComplete="email" {...invalid("email")} />
        {fieldError("email")}
      </label>
      {sample && (
        <label className="flex flex-col gap-1.5 text-chip">
          {t.sample.visitDate}
          <input className="field" name="visitDate" type="date" min={minDay} aria-describedby={errors.visitDate ? `${uid}-visitDate` : `${uid}-visit-hint`} {...(errors.visitDate ? { "aria-invalid": true } : {})} />
          <span id={`${uid}-visit-hint`} className="text-small text-fg-secondary">{t.sample.visitDateHint}</span>
          {fieldError("visitDate")}
        </label>
      )}
      {showArea && (
        <label className="flex flex-col gap-1.5 text-chip">
          {t.area}
          <input className="field" name="area" inputMode="decimal" {...invalid("area")} />
          {fieldError("area")}
        </label>
      )}
      <label className="col-span-full flex flex-col gap-1.5 text-chip">
        {t.message}
        <textarea className="field min-h-28" name="message" rows={3} defaultValue={defaultMessage} {...invalid("message")} />
        {fieldError("message")}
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
      {/* съгласието: текстът е ВРЕМЕНЕН и чака потвърждение от собственика и юрист (content/inquiry.ts) */}
      <div className="col-span-full flex flex-col gap-1.5 text-chip">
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
      <p className="col-span-full text-small text-fg-secondary">{t.contactHint}</p>
      {errors.products && (
        <p id={`${uid}-products`} className="col-span-full text-small font-medium text-wine">{errors.products}</p>
      )}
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
      {/* при разработка записът е в локалното хранилище и има номер: показва се и в „Демо“ */}
      {state.kind === "demo" && state.number && (
        <div role="status" className="col-span-full flex flex-col gap-1">
          <InquiryReceipt number={state.number} withTarget />
        </div>
      )}
      <button type="submit" className="btn btn-p col-span-full justify-self-start max-sm:w-full" disabled={state.kind === "sending"}>
        {state.kind === "sending" ? t.sending : sample ? (products.length > 1 ? t.sample.submitMany : t.sample.submit) : t.submit}
      </button>
    </form>
  );
}
