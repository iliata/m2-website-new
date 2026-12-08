/**
 * Номерът на запитването след изпращане: „Запитване Z-2026-000123. Запишете си номера.“ (етап А3 на плана за
 * доверието). Показва се във всяка форма, щом сървърът е върнал номер. Срокът за отговор е временна стойност
 * (content/inquiry.ts).
 */
import { inquiryReceipt as t } from "@/content/inquiry";

export function InquiryReceipt({ number, withTarget = false }: { number?: string; withTarget?: boolean }) {
  if (!number) return withTarget ? <p className="text-fg-secondary">{t.target}</p> : null;
  return (
    <>
      <p className="text-chip">
        {t.numberLead}{" "}
        <strong className="font-medium text-wine" data-inquiry-number>
          {number}
        </strong>
        . {t.numberNote}
      </p>
      {withTarget && <p className="text-chip text-fg-secondary">{t.target}</p>}
    </>
  );
}
