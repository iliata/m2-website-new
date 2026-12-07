import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminEnabled } from "@/lib/admin/auth";
import "@/styles/admin.css";

/**
 * Админ панелът (ADMIN_PLAN.md, локален режим). Затворен по подразбиране: без доставчик на вход (продукционна версия
 * без Supabase Auth) всеки адрес тук дава 404. Стиловете на панела се зареждат само тук, не в публичните страници.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Панел | М2 Флорингс", template: "%s | Панел М2" },
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  if (!adminEnabled()) notFound();
  return <div className="ad">{children}</div>;
}
