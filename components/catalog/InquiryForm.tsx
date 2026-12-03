/**
 * Запитване за оферта от страницата на серия (CLAUDE.md, правило 1.3; решение 10, Фаза 3).
 * Продуктът е попълнен. Изпращането идва във Фаза 4 — дотогава формата е ясно означена като демо и не изпраща.
 */
import { seriesText } from "@/content/catalog";
import { site } from "@/content/site";

export function InquiryForm({ productName, code }: { productName: string; code: string }) {
  const f = seriesText.form;
  return (
    <section id="zapitvane" className="wrap mt-26 scroll-mt-6">
      <div className="flex flex-wrap gap-x-16 gap-y-8 rounded-hero bg-wine-soft p-panel">
        <div className="flex flex-[1_1_var(--m2-basis-260)] flex-col gap-3">
          <h2 className="h2">{f.title}</h2>
          <p className="text-fg-secondary">
            <span className="tag static mr-2 inline-block bg-wine">Демо</span>
            {f.demo}{" "}
            <a className="font-medium hover:text-wine" href={`mailto:${site.inquiryEmail.default}`}>
              {site.inquiryEmail.default}
            </a>
            .
          </p>
        </div>
        <form className="grid flex-[2_1_var(--m2-basis-480)] grid-cols-2 gap-4 max-sm:grid-cols-1" aria-describedby="zapitvane-demo">
          <label className="col-span-full flex flex-col gap-1.5 text-chip">
            {f.product}
            <input className="field" name="product" readOnly defaultValue={`${productName} (${code})`} />
          </label>
          <label className="flex flex-col gap-1.5 text-chip">
            {f.name}
            <input className="field" name="name" autoComplete="name" />
          </label>
          <label className="flex flex-col gap-1.5 text-chip">
            {f.phone}
            <input className="field" name="phone" type="tel" autoComplete="tel" />
          </label>
          <label className="flex flex-col gap-1.5 text-chip">
            {f.email}
            <input className="field" name="email" type="email" autoComplete="email" />
          </label>
          <label className="flex flex-col gap-1.5 text-chip">
            {f.area}
            <input className="field" name="area" inputMode="decimal" />
          </label>
          <label className="col-span-full flex flex-col gap-1.5 text-chip">
            {f.message}
            <textarea className="field min-h-28" name="message" rows={3} />
          </label>
          <p id="zapitvane-demo" className="sr-only">
            {f.demo} {site.inquiryEmail.default}
          </p>
          <button type="button" className="btn btn-p col-span-full justify-self-start opacity-60" disabled aria-disabled="true">
            {f.submit}
          </button>
        </form>
      </div>
    </section>
  );
}
