import type { Metadata } from "next";
import { ShowroomHome } from "@/components/home/ShowroomHome";

export const metadata: Metadata = {
  title: "М2 Флорингс | Материали",
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <ShowroomHome version="v2" />;
}
