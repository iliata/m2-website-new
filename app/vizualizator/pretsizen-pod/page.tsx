import { redirect } from "next/navigation";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Старият адрес на визуализатора на под: сега всичко е на /vizualizator. Параметрите се пренасят. */
export default async function LegacyFloorPage({ searchParams }: Props) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["staya", "pod", "posoka", "material", "proekt"]) {
    const value = params[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) query.set(key, first);
  }
  const text = query.toString();
  redirect(text ? `/vizualizator?${text}` : "/vizualizator");
}
