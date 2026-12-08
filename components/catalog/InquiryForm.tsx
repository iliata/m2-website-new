/**
 * Запитване за оферта от страницата на серия (CLAUDE.md, правило 1.3; решение 10, Фаза 3).
 * Изпращането е от Фаза 4 (решение 9): без ключовете формата е „Демо“ и не праща нищо.
 */
import { InquiryFields } from "@/components/InquiryFields";
import { inquiryText } from "@/content/my-room";

export function InquiryForm({ productName, code, href, live, pro, askArea = true }: { productName: string; code: string; href: string; live: boolean; pro?: boolean; askArea?: boolean }) {
  return (
    <section id="zapitvane" className="wrap mt-26 scroll-mt-6">
      <div className="flex flex-wrap gap-x-16 gap-y-8 rounded-hero bg-wine-soft p-panel">
        <div className="flex flex-[1_1_var(--m2-basis-260)] flex-col gap-3">
          <h2 className="h2">{inquiryText.title}</h2>
          <p className="text-fg-secondary">{askArea ? inquiryText.lead : inquiryText.leadNoArea}</p>
        </div>
        <div className="flex-[2_1_var(--m2-basis-480)]">
          <InquiryFields source="product" products={[{ name: productName, code, href }]} live={live} pro={pro} askArea={askArea} />
        </div>
      </div>
    </section>
  );
}
