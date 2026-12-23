/**
 * Снимките от огледалото в R2 (docs/IMAGES.md). Тази част е без сървър и без файлове: ползват я и браузърът
 * (loader-ът на next/image), и сървърът.
 *
 * Адресът на огледалото: `${MIRROR_BASE}/m/<името на оригинала>/w<ширина>.webp`. Името е същото като на
 * m2-bg.com/img/<име>, затова оригиналът винаги се връща без справочник (`originalOf`). Кое е огледано решава
 * сървърът по справочника (lib/images/resolve.ts): данните стигат до страниците с адреса за 1200 px, а тук
 * само се сменя ширината.
 *
 * Без `NEXT_PUBLIC_M2_IMAGE_BASE` огледалото е изключено и всичко е както преди.
 */
export const MIRROR_BASE = (process.env.NEXT_PUBLIC_M2_IMAGE_BASE ?? "").replace(/\/+$/, "");
export const MIRROR_WIDTHS = [320, 640, 1200] as const;
export const mirrorOn = () => MIRROR_BASE.length > 0;

const OLD_ORIGIN = "https://m2-bg.com/img/";
const NAME = /^[A-Za-z0-9._-]+$/;
const KEY = /\/m\/([A-Za-z0-9._-]+)\/w(?:320|640|1200)\.webp$/;

/** Адресът в огледалото за име на оригинала и ширина */
export function mirrorUrl(name: string, width: (typeof MIRROR_WIDTHS)[number] = 1200): string {
  if (!NAME.test(name)) throw new Error(`Непознато име на снимка: ${name}`);
  return `${MIRROR_BASE}/m/${name}/w${width}.webp`;
}

/** Името на оригинала, ако адресът е от огледалото */
export function mirroredName(src: string | undefined): string | undefined {
  if (!src || !MIRROR_BASE || !src.startsWith(`${MIRROR_BASE}/m/`)) return undefined;
  return KEY.exec(src)?.[1];
}

/** Най-малкият готов размер, който покрива исканата ширина (без увеличаване: по-широкото е 1200) */
export function mirrorWidth(width: number): (typeof MIRROR_WIDTHS)[number] {
  return MIRROR_WIDTHS.find((w) => w >= width) ?? 1200;
}

/** Адресът от огледалото за исканата ширина; undefined, ако снимката не е от огледалото */
export function mirrorAt(src: string | undefined, width: number): string | undefined {
  const name = mirroredName(src);
  return name ? mirrorUrl(name, mirrorWidth(width)) : undefined;
}

/** Оригиналният адрес на m2-bg.com за снимка от огледалото; всяка друга се връща както е */
export function originalOf(src: string): string {
  const name = mirroredName(src);
  return name ? `${OLD_ORIGIN}${name}` : src;
}

/** Една и съща снимка, независимо дали адресът е оригиналът или копието в огледалото */
export const sameImage = (a: string | undefined, b: string | undefined) => !!a && !!b && originalOf(a) === originalOf(b);
