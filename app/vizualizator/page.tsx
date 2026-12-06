import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PhotoStudio } from "@/components/visualizer/PhotoStudio";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = {
  title: "Визуализатор на стая | М2 Флорингс",
  description: "Пробвайте подове, облицовки, врати и санитария върху снимка на вашата стая.",
  alternates: { canonical: "/vizualizator" },
};

const one = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;

export default async function StudioPage({ searchParams }: Props) {
  const params = await searchParams;
  if (!one(params.material) && !one(params.proekt) && (one(params.pod) || one(params.staya))) {
    const legacy = new URLSearchParams();
    for (const key of ["staya", "pod", "posoka", "podredba"]) {
      const value = one(params[key]);
      if (value) legacy.set(key, value);
    }
    redirect(`/vizualizator/pretsizen-pod?${legacy}`);
  }
  return <>
    <div className="wrap"><Header /></div>
    <main id="main" className="wrap m2-inner-main">
      <h1 className="m2-content-title">Подредете своята стая</h1>
      <PhotoStudio initialMaterial={one(params.material)} projectId={one(params.proekt)} />
      <div className="flex flex-wrap gap-5 mt-6">
        <Link href="/produkti" className="m2-text-link">Намерете материал в каталога</Link>
        <Link prefetch={false} href="/vizualizator/pretsizen-pod" className="m2-text-link">Прецизно нареждане на под</Link>
      </div>
    </main>
    <Footer />
  </>;
}
