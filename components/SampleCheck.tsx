/**
 * „Проверете мостра преди посещение“ (план за доверието, възможност 8): клиентът пита дали тези продукти са изложени в
 * шоурума, по желание с деня на посещението. Това е запитване с източник `sample_check` през същата форма и същия
 * запис (lib/inquiries/capture.ts): получава номер. Отговорът е на служител; сайтът не казва, че мострата е там.
 * Затворено, докато не го поискат, както „Обадете ми се“.
 */
import { InquiryFields, type FormProduct } from "@/components/InquiryFields";
import { inquiryText } from "@/content/my-room";

const t = inquiryText.sample;

export function SampleCheck({ products, live, pro }: { products: FormProduct[]; live: boolean; pro?: boolean }) {
  if (!products.length) return null;
  return (
    <details className="group" data-sample-check>
      <summary className="flex min-h-control cursor-pointer list-none items-center gap-2 font-medium text-wine">
        {products.length > 1 ? t.toggleMany : t.toggle}
        <span aria-hidden="true" className="transition-transform duration-(--m2-fast) group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="mt-3 flex flex-col gap-4">
        <p className="text-fg-secondary">{t.lead}</p>
        <InquiryFields source="sample_check" products={products} live={live} pro={pro} askArea={false} />
      </div>
    </details>
  );
}
