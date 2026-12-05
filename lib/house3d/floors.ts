"use server";
/**
 * Подовете за смяна в 3D къщата: същият списък като във визуализатора (`visualizerFloors()`), през каталога.
 * Вика се от браузъра едва когато посетителят влезе в стая (не тежи на началната страница).
 */
import { catalog } from "@/lib/catalog";
import { priceText } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { visualizerFloors } from "@/lib/catalog/visualizer";
import type { HouseFloor } from "./types";

export async function houseFloors(): Promise<HouseFloor[]> {
  const [list, categories] = await Promise.all([visualizerFloors(), catalog.categories()]);
  const tree = new CategoryTree(categories);
  return list.map(({ series: s, variant: v, planks }) => ({
    id: v.id,
    name: s.name,
    colorName: v.colorName ?? undefined,
    price: v.price ? priceText(v.price) : undefined,
    href: seriesHref(s, tree, v),
    image: v.images[0],
    planks,
  }));
}
