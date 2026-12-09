/**
 * Дали формите показват „Демо“. Изпращането на имейли е в lib/mail/ (Brevo, DECISIONS.md № 36–38); старият път през
 * Supabase Storage е махнат. Без ключ за Brevo писмата не тръгват към никого, затова формата е „Демо“.
 */
import "server-only";

export function inquiryLive(): boolean {
  return !!process.env.BREVO_API_KEY?.trim();
}
