/**
 * Проектът от връзка за споделяне: по id на вариантите от адреса взима името, кода, снимката и адреса на всеки
 * продукт от справочника по вариант (lib/catalog/lookup-key.ts), който се смята от каталога при сборката.
 *
 * Всичко показано идва от каталога, не от адреса: във връзката има само id и стаи (lib/project/state.ts).
 */
import type { RoomId } from "@/content/rooms";
import type { LookupEntry } from "@/lib/catalog/lookup-key";
import { decodeShare, groupByRoom, type RoomGroup } from "./state";

export interface ResolvedItem {
  variantId: string;
  /** името от каталога, с цвета */
  name: string;
  code: string;
  /** размерът за хората („270 × 2200 мм, 11 мм“), ако данните го носят */
  size: string | null;
  href: string;
  image: string | null;
  room: RoomId | null;
}

export interface ResolvedProject {
  groups: RoomGroup<ResolvedItem>[];
  count: number;
  /** колко id от връзката вече ги няма в каталога */
  missing: number;
}

/** id на вариантите във връзката, в реда им */
export const sharedIds = (text: unknown): string[] => decodeShare(text).map((ref) => ref.variantId);

export function resolveShared(text: unknown, entries: Record<string, LookupEntry>): ResolvedProject {
  const items: ResolvedItem[] = [];
  let missing = 0;
  for (const ref of decodeShare(text)) {
    const found = entries[ref.variantId];
    if (!found) {
      missing++;
      continue;
    }
    items.push({ variantId: ref.variantId, name: found.n, code: found.c, size: found.s ?? null, href: found.h, image: found.i ?? null, room: ref.room });
  }
  return { groups: groupByRoom(items), count: items.length, missing };
}
