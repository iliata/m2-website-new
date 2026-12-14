"use client";
import { NavRecover } from "@/components/NavRecover";

/** Грешка при рисуване или преход: виж components/NavRecover.tsx */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  return <NavRecover error={error} />;
}
