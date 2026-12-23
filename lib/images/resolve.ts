/**
 * Справочникът на огледалото (docs/IMAGES.md): оригинален адрес на m2-bg.com → копието в R2, с връщане към
 * оригинала, ако снимката още не е огледана. Работи в Node (разработка, `next build`, `npm run shards`) и чете
 * `.image-mirror/map.json` (извън git; `node scripts/images/mirror.mjs map` го прави от манифеста).
 *
 * Изключено (всичко се връща както е), ако няма `NEXT_PUBLIC_M2_IMAGE_BASE`, ако файлът липсва или е за друг адрес.
 * В Cloudflare Workers не се ползва: страниците и парчетата на каталога са сглобени с готовите адреси.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { MIRROR_BASE, mirrorOn, mirrorUrl } from "./mirror";

interface MapFile {
  base: string;
  images: Record<string, string>;
}

let cached: { file: string; images: Map<string, string> | null } | null = null;

export const mirrorMapFile = () => process.env.M2_IMAGE_MIRROR_MAP || path.join(/*turbopackIgnore: true*/ process.cwd(), ".image-mirror", "map.json");

function load(): Map<string, string> | null {
  if (!mirrorOn()) return null;
  const file = mirrorMapFile();
  if (cached?.file === file) return cached.images;
  let images: Map<string, string> | null = null;
  try {
    const data = JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as MapFile;
    if (data.base?.replace(/\/+$/, "") === MIRROR_BASE) images = new Map(Object.entries(data.images ?? {}));
    else console.warn(`[image-mirror] ${file} е за ${data.base}, а сайтът е за ${MIRROR_BASE}: огледалото е изключено`);
  } catch {
    images = null;
  }
  cached = { file, images };
  return images;
}

/** Само за тестовете: забравя заредения справочник */
export function resetMirrorMap() {
  cached = null;
}

/** Адресът, който сайтът показва: копието в R2 (1200 px), ако го има, иначе оригиналът */
export function resolveImage(src: string): string;
export function resolveImage(src: string | undefined): string | undefined;
export function resolveImage(src: string | null): string | null;
export function resolveImage(src: string | null | undefined): string | null | undefined {
  if (!src) return src;
  const name = load()?.get(src);
  return name ? mirrorUrl(name) : src;
}

/** Колко от дадените адреси са огледани (за проверката на каталога) */
export function mirrorCoverage(urls: Iterable<string>): { mirrored: number; total: number; enabled: boolean } {
  const images = load();
  let mirrored = 0;
  let total = 0;
  for (const url of urls) {
    total++;
    if (images?.has(url)) mirrored++;
  }
  return { mirrored, total, enabled: !!images };
}

interface Pictured {
  images: string[];
  primaryImage?: string;
  imageAlts?: Record<string, string>;
}

/** Вариантът с адресите от огледалото (снимките, главната снимка, alt текстовете по адрес) */
export function resolveVariantImages<T extends Pictured>(variant: T): T {
  if (!load()) return variant;
  const images = variant.images.map((src) => resolveImage(src));
  if (images.every((src, i) => src === variant.images[i])) return variant;
  const out: T = { ...variant, images };
  if (variant.primaryImage) out.primaryImage = resolveImage(variant.primaryImage);
  if (variant.imageAlts) out.imageAlts = Object.fromEntries(Object.entries(variant.imageAlts).map(([src, alt]) => [resolveImage(src), alt]));
  return out;
}

/** Серията с адресите от огледалото във всички варианти */
export function resolveSeriesImages<T extends { variants: Pictured[] }>(series: T): T {
  if (!load()) return series;
  return { ...series, variants: series.variants.map(resolveVariantImages) };
}
