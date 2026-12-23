/**
 * Покритието на огледалото на снимките (docs/IMAGES.md): колко от старите адреси вече са в R2, колко не са
 * успели, колко ги няма и на стария сайт и колко още не са опитвани. Чете само манифеста (scripts/images/mirror.mjs).
 */
export type MirrorEntry = { status?: string; uploaded?: Record<string, boolean>; httpStatus?: number; error?: string };
export type MirrorManifest = { entries: Record<string, MirrorEntry | undefined> };
/** mirrored: в R2 във всички размери; downloaded: изтеглена, още не качена; not_found: 404/410 или HTML вместо снимка */
export type MirrorState = "mirrored" | "downloaded" | "failed" | "not_found" | "not_attempted";
export const MIRROR_STATES: readonly MirrorState[] = ["mirrored", "downloaded", "failed", "not_found", "not_attempted"];

export function mirrorState(entry: MirrorEntry | undefined, widths: readonly number[] = [320, 640, 1200]): MirrorState {
  switch (entry?.status) {
    case "ok":
      return widths.every((w) => entry.uploaded?.[`w${w}`]) ? "mirrored" : "downloaded";
    case "not_found":
    case "invalid":
      return "not_found";
    case "failed":
      return "failed";
    default:
      return "not_attempted";
  }
}

export function mirrorCoverageCounts(urls: Iterable<string>, manifest: MirrorManifest | null) {
  const counts = Object.fromEntries(MIRROR_STATES.map((s) => [s, 0])) as Record<MirrorState, number>;
  let total = 0;
  for (const url of new Set(urls)) {
    total++;
    counts[mirrorState(manifest?.entries[url])]++;
  }
  return { total, ...counts };
}

export type ImageUse = { url: string; key: string; label: string; href?: string; group: string };
export type MissingProduct = { key: string; label: string; href?: string; group: string; urls: string[] };

/** снимките, които ги няма и на стария сайт, по продукт (или статия/страница); подредени по група и име */
export function missingByProduct(uses: Iterable<ImageUse>, manifest: MirrorManifest | null): MissingProduct[] {
  const out = new Map<string, MissingProduct>();
  for (const use of uses) {
    if (mirrorState(manifest?.entries[use.url]) !== "not_found") continue;
    const row = out.get(use.key) ?? { key: use.key, label: use.label, href: use.href, group: use.group, urls: [] };
    if (!row.urls.includes(use.url)) row.urls.push(use.url);
    out.set(use.key, row);
  }
  return [...out.values()].sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label, "bg"));
}
