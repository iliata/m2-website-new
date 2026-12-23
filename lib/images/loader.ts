/**
 * Loader-ът на next/image, когато огледалото е включено (`NEXT_PUBLIC_M2_IMAGE_BASE`, next.config.ts).
 * Снимка от огледалото → готовият размер в R2 (320 / 640 / 1200 px, WebP q75), без Worker и без преоразмеряване
 * при заявка. Всяка друга снимка (на сайта или още неогледана от m2-bg.com) се подава както е, точно както при
 * `unoptimized` на пробния сайт досега.
 */
import { mirrorAt } from "./mirror";

export default function m2ImageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  return mirrorAt(src, width) ?? src;
}
