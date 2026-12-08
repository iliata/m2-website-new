/**
 * Данните за „Помещения“ (полиране, шести кръг): за всяка стая групите продукти с по няколко примера.
 * Чете само през CatalogSource (правило 9) и не разчита на нищо от сегашните данни: липсваща снимка, липсваща цена,
 * дълго име, празна група или стая без нито един продукт са нормални случаи.
 */
import { catalogText } from "@/content/catalog";
import { type RoomGroupId, roomGroupAnchors, roomGroups, roomPages, roomPageText, roomPhotos } from "@/content/room-pages";
import { type RoomId, rooms, roomThe } from "@/content/rooms";
import { catalog } from "@/lib/catalog";
import { cardPrice, cardVariant, variantName } from "@/lib/catalog/query";
import { type RoomGroup, roomProducts } from "@/lib/catalog/room-page";
import { categoryChain, CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { derived } from "@/lib/storage/data-files";
import { studioRooms } from "@/lib/visualizer/studio-catalog";

export interface PickerItem {
  id: string;
  name: string;
  href: string;
  image: string | null;
  price: string;
}

export interface PickerGroup {
  id: RoomGroupId;
  title: string;
  total: number;
  /** мястото на групата в страницата на стаята */
  href: string;
  items: PickerItem[];
}

export interface PickerRoom {
  id: RoomId;
  label: string;
  /** „хола“, „кухнята“ */
  the: string;
  photo: { wide: string; tall: string; alt: string } | null;
  href: string;
  groups: PickerGroup[];
  /** Визуализаторът: примерната стая, ако я има; иначе своя снимка; null, когато няма какво да се пробва (тераса) */
  tryLink: { href: string; label: string } | null;
}

/** Групите, които визуализаторът може да покаже (подове, стени, врати, плочки, санитария) */
const TRYABLE: RoomGroupId[] = ["floors", "walls", "doors", "tiles", "sanitary"];

export function groupTitle(room: RoomId, g: RoomGroupId): string {
  const page = roomPages[room];
  return g === "walls" && page.wallsTitle ? page.wallsTitle : roomGroups[g].title;
}

export function tryLinkOf(room: RoomId, groups: { id: RoomGroupId }[], sampleRooms: Set<string>): PickerRoom["tryLink"] {
  if (!groups.some((g) => TRYABLE.includes(g.id))) return null;
  return sampleRooms.has(room) ? { href: `/vizualizator?staya=${room}`, label: roomPageText.trySample } : { href: "/vizualizator", label: roomPageText.tryOwn };
}

/** Примерните стаи на визуализатора; ако ги няма, остава само „на своя снимка“ */
export async function sampleRoomIds(): Promise<Set<string>> {
  try {
    return new Set((await studioRooms()).map((r) => r.id));
  } catch {
    return new Set();
  }
}

/** Всички стаи с групите си и по `perGroup` примера от всяка */
export function pickerRooms(perGroup = 4): Promise<PickerRoom[]> {
  // страницата „Помещения“ пита само с 4: този подбор е сметнат предварително за готовия сайт
  return perGroup === 4 ? derived("picker-rooms-4", () => computePickerRooms(4)) : computePickerRooms(perGroup);
}

async function computePickerRooms(perGroup: number): Promise<PickerRoom[]> {
  const [all, categories, samples] = await Promise.all([catalog.listSeries(), catalog.categories(), sampleRoomIds()]);
  const tree = new CategoryTree(categories);
  const chain = categoryChain(tree);
  return rooms.map((room) => {
    const found: RoomGroup[] = roomProducts(all, room.id, roomPages[room.id].groups, chain, () => perGroup);
    const groups: PickerGroup[] = found.map((g) => ({
      id: g.id,
      title: groupTitle(room.id, g.id),
      total: g.total,
      href: `/pomeshtenia/${room.id}#${roomGroupAnchors[g.id]}`,
      items: g.items.map(({ series }) => {
        const v = cardVariant(series);
        return { id: series.id, name: v ? variantName(series, v) : series.name, href: seriesHref(series, tree, v), image: v?.images[0] ?? null, price: cardPrice(series) ?? catalogText.priceOnRequest };
      }),
    }));
    return { id: room.id, label: room.label, the: roomThe[room.id], photo: roomPhotos[room.id] ?? null, href: `/pomeshtenia/${room.id}`, groups, tryLink: tryLinkOf(room.id, groups, samples) };
  });
}
