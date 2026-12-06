import type { Metadata } from "next";
import { Front } from "@/components/home/Front";

/** Временна страница: концепция за първия екран. Не се индексира. */
export const metadata: Metadata = { title: "Концепция за първия екран", robots: { index: false, follow: false } };

export default function Page() {
  return <Front concept="b" />;
}
