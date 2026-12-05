import type { Metadata } from "next";
import { InteriorPage } from "@/components/retail/InteriorPage";
import { ShowroomDetails } from "@/components/retail/ShowroomDetails";

export const metadata: Metadata = {
  title: "Шоурум в София | М2 Флорингс",
  description: "Вижте подове, врати, облицовки и обзавеждане за баня в шоурума на М2 Флорингс в София.",
  alternates: { canonical: "/shourum" },
};

export default function ShowroomPage() {
  return <InteriorPage title="Посетете шоурума" eyebrow="М2 Флорингс · София"><ShowroomDetails /></InteriorPage>;
}
