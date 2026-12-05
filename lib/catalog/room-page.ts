/**
 * Продуктите на страницата на стаята (Фаза 5): по групи, отбелязаните за стаята първи, после препоръчаните.
 * Чиста функция — категориите идват отвън (`chain`).
 */
import type { RoomGroupId } from "@/content/room-pages";
import { recommendedRank } from "./query";
import { ROOM_CATEGORIES, roomTier, type RoomTier } from "./rooms";
import type { RoomKey, Series } from "./types";

/** В коя група на страницата на стаята е серията (undefined — в никоя) */
export function roomGroupOf(s: Series, chain: string[]): RoomGroupId | undefined {
  switch (s.sectionId) {
    case "floors":
      return "floors";
    case "walls":
      return "walls";
    case "doors":
      return "doors";
    case "outdoor":
      return "outdoor";
    case "bath":
      if (chain.includes(ROOM_CATEGORIES.tiles)) return "tiles";
      if (chain.includes(ROOM_CATEGORIES.sanitary)) return "sanitary";
      return undefined;
    default:
      return undefined;
  }
}

export interface RoomGroup {
  id: RoomGroupId;
  total: number;
  items: { series: Series; tier: RoomTier }[];
}

export function roomProducts(all: Series[], room: RoomKey, groups: RoomGroupId[], chainOf: (s: Series) => string[], limit: (g: RoomGroupId) => number): RoomGroup[] {
  const byGroup = new Map<RoomGroupId, { series: Series; tier: RoomTier }[]>(groups.map((g) => [g, []]));
  for (const s of all) {
    const tier = roomTier(s, room);
    if (!tier) continue;
    const g = roomGroupOf(s, chainOf(s));
    if (g) byGroup.get(g)?.push({ series: s, tier });
  }
  const rank = (a: { series: Series; tier: RoomTier }, b: { series: Series; tier: RoomTier }) => {
    if (a.tier !== b.tier) return a.tier === "marked" ? -1 : 1;
    const ra = recommendedRank(a.series);
    const rb = recommendedRank(b.series);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return a.series.name.localeCompare(b.series.name, "bg");
  };
  return groups
    .map((id) => {
      const list = (byGroup.get(id) ?? []).sort(rank);
      return { id, total: list.length, items: list.slice(0, limit(id)) };
    })
    .filter((g) => g.total > 0);
}
