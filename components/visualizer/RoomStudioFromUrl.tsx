"use client";
/**
 * Визуализаторът с избора от адреса, прочетен в браузъра (DECISIONS.md № 146). Адресите от по-старите версии
 * продължават да работят: ?staya=<стая>, ?pod=<под> (и ?posoka=), ?material=<продукт>, ?proekt=<запазена стая>.
 */
import { useMemo, type ComponentProps } from "react";
import { paramsOf, useFirstSearch } from "@/lib/routing/first-search";
import { RoomStudio } from "./RoomStudio";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const itemId = (v: string | undefined) => (v && /^item-\d{1,12}$/u.test(v) ? v : undefined);

export function RoomStudioFromUrl({ rooms }: Pick<ComponentProps<typeof RoomStudio>, "rooms">) {
  const search = useFirstSearch();
  const initial = useMemo(() => {
    const params = paramsOf(search);
    const direction = one(params.posoka);
    return {
      material: itemId(one(params.material)) ?? itemId(one(params.pod)),
      project: one(params.proekt)?.slice(0, 40),
      room: one(params.staya)?.slice(0, 20),
      direction: direction === "0" ? 0 : direction === "90" ? 90 : undefined,
    };
  }, [search]);
  return <RoomStudio key={search} rooms={rooms} initial={initial} />;
}
