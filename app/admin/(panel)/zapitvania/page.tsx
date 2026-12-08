import { redirect } from "next/navigation";
import { requirePage } from "@/lib/admin/guard";
import { siteInquiriesBase } from "@/lib/admin/site-inquiries/params";

/**
 * Старият адрес на запитванията. Екранът с примерни данни е махнат; единственият списък е този със запитванията
 * от формите на сайта. Първо минава проверката за вход (в продукционна версия панелът дава 404), после пренасочва.
 */
export default async function OldInquiries() {
  await requirePage("dashboard.view", "inquiries.old-url");
  redirect(siteInquiriesBase);
}
