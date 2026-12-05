import "server-only";
import { catalog } from "@/lib/catalog";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { visualizerFloors } from "@/lib/catalog/visualizer";
import { priceText, variantName } from "@/lib/catalog/query";
import type { Series, Variant } from "@/lib/catalog/types";
import type { StudioMaterial, Surface } from "./studio-types";

const doors = ["item-9888", "item-9976", "item-10023", "item-10053", "item-10059"];
const fixtures = ["item-5291", "item-5296", "item-5359", "item-5246", "item-5868", "item-5874", "item-6097"];
const tileCategory = "cat-106";

export function studioSurface(variant: Variant, rootId: string, floorReady: boolean): Surface | undefined {
  if (!variant.images.length) return undefined;
  if (floorReady) return "floor";
  if (rootId === tileCategory || rootId === "cat-62") return "wall";
  if (doors.includes(variant.id)) return "door";
  if (fixtures.includes(variant.id)) return "fixture";
  return undefined;
}

export async function studioMaterials(initialMaterial?: string) {
  const [all, cats, floorList, initial] = await Promise.all([
    catalog.listSeries(), catalog.categories(), visualizerFloors(), initialMaterial ? catalog.getVariant(initialMaterial) : null,
  ]);
  const tree = new CategoryTree(cats);
  const model = (series: Series, variant: Variant, kind: Surface): StudioMaterial => ({
    id: variant.id,
    name: variantName(series, variant),
    image: variant.images[0],
    href: seriesHref(series, tree, variant),
    code: variant.code,
    price: variant.price ? priceText(variant.price) : undefined,
    kind,
  });

  function select(kind: Surface, catalogGroup: string) {
    const list: StudioMaterial[] = [];
    const families = new Set<string>();
    for (const series of all) {
      if (tree.root(series.categoryId)?.id !== catalogGroup) continue;
      const variant = series.variants.find((option) => option.images.length > 0);
      if (!variant) continue;
      const family = series.brand ?? series.name.split(" ").slice(0, 3).join(" ");
      if (families.has(family)) continue;
      families.add(family);
      list.push(model(series, variant, kind));
      if (list.length === 14) break;
    }
    return list;
  }

  async function byId(ids: string[], kind: Surface) {
    const found = await Promise.all(ids.map((id) => catalog.getVariant(id)));
    return found.flatMap((item) => item?.variant.images.length ? [model(item.series, item.variant, kind)] : []);
  }

  const options = {
    floor: [...floorList.map(({ series, variant, planks }) => ({ ...model(series, variant, "floor"), planks })), ...select("floor", tileCategory)],
    wall: [...select("wall", tileCategory), ...select("wall", "cat-62")],
    door: await byId(doors, "door"),
    fixture: await byId(fixtures, "fixture"),
  };
  if (initial) {
    const { series, variant } = initial;
    const floorReady = floorList.some(({ variant: option }) => option.id === variant.id);
    const kind = studioSurface(variant, tree.root(series.categoryId)?.id ?? "", floorReady);
    if (kind && !options[kind].some((option) => option.id === variant.id)) options[kind].unshift(model(series, variant, kind));
  }
  return options;
}
