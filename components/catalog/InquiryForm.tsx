/**
 * Запитване за оферта от страницата на серия (CLAUDE.md, правило 1.3; решение 10, Фаза 3).
 * Изпращането е от Фаза 4 (решение 9): без ключовете формата е „Демо“ и не праща нищо.
 */
import { CallbackForm } from "@/components/CallbackForm";
import { InquiryFields } from "@/components/InquiryFields";
import { SampleCheck } from "@/components/SampleCheck";
import { seriesText } from "@/content/catalog";
import { callbackText } from "@/content/inquiry";
import { inquiryText } from "@/content/my-room";

/** askPrice: продуктът няма цена на сайта; формата е „Поискайте цена“ с готово съобщение (жалба T06) */
export function InquiryForm({ productName, code, href, live, pro, askArea = true, askPrice = false }: { productName: string; code: string; href: string; live: boolean; pro?: boolean; askArea?: boolean; askPrice?: boolean }) {
  return (
    <section id="zapitvane" className="wrap mt-26 scroll-mt-6">
      <div className="flex flex-wrap gap-x-16 gap-y-8 rounded-hero bg-wine-soft p-panel">
        <div className="flex flex-[1_1_var(--m2-basis-260)] flex-col gap-3">
          <h2 className="h2">{askPrice ? seriesText.askPrice : inquiryText.title}</h2>
          {askPrice && <p className="text-fg-secondary">{seriesText.askPriceNote}</p>}
          <p className="text-fg-secondary">{askArea ? inquiryText.lead : inquiryText.leadNoArea}</p>
          {/* „Обадете ми се“: кратката заявка, затворена, докато не я поискат (ADMIN_PLAN.md, решение 7) */}
          <details className="group mt-2" data-callback>
            <summary className="flex min-h-control cursor-pointer list-none items-center gap-2 font-medium text-wine">
              {callbackText.toggle}
              <span aria-hidden="true" className="transition-transform duration-(--m2-fast) group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="mt-3">
              <CallbackForm product={{ name: productName, code, href }} pro={pro} />
            </div>
          </details>
          <SampleCheck products={[{ name: productName, code, href }]} live={live} pro={pro} />
        </div>
        <div className="flex-[2_1_var(--m2-basis-480)]">
          <InquiryFields source="product" products={[{ name: productName, code, href }]} live={live} pro={pro} askArea={askArea} defaultMessage={askPrice ? seriesText.askPriceMessage(productName) : undefined} />
        </div>
      </div>
    </section>
  );
}
