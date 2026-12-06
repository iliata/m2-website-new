import type { Metadata } from "next";
import { ShowroomHome } from "@/components/home/ShowroomHome";

export const metadata: Metadata = {
  title: "М2 Флорингс | Подове, врати, стени и баня в София",
  description: "Изберете подове, облицовки, врати и санитария. Пробвайте ги на снимка и ги вижте на живо в шоурума на М2 Флорингс в София.",
  alternates: { canonical: "/" },
  openGraph: { images: ["/img/m2-interior.webp"] },
};

export default function HomePage() {
  return <ShowroomHome version="v1" />;
}
