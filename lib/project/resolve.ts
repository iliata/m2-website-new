/**
 * Проектът от връзка за споделяне: по id на вариантите от адреса намира в каталога името, кода, снимката и адреса
 * на всеки продукт. Работи на сървъра и чете само през lib/catalog (CLAUDE.md, правило 9).
 *
 * Всичко показано идва от каталога, не от адреса: във връзката има само id и стаи (lib/project/state.ts).
 */
import { catalog } from "@/lib/catalog";
import { variantName } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import type { RoomId } from "@/content/rooms";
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

export async function resolveShared(text: unknown): Promise<ResolvedProject> {
  const refs = decodeShare(text);
  if (!refs.length) return { groups: [], count: 0, missing: 0 };
  const tree = new CategoryTree(await catalog.categories());
  const items: ResolvedItem[] = [];
  let missing = 0;
  for (const ref of refs) {
    const found = await catalog.getVariant(ref.variantId);
    if (!found) {
      missing++;
      continue;
    }
    const { series, variant } = found;
    items.push({
      variantId: variant.id,
      name: variantName(series, variant, ", "),
      code: variant.code,
      size: variant.formatLabel,
      href: seriesHref(series, tree, variant),
      image: variant.primaryImage ?? variant.images[0] ?? null,
      room: ref.room,
    });
  }
  return { groups: groupByRoom(items), count: items.length, missing };
}
