/**
 * Готовите страници на пробния сайт в Cloudflare (cloudflare/worker.ts, scripts/cf-build.mjs).
 *
 * При сборката всяка публична страница се записва като готов HTML файл под `/_html/…`. Worker-ът го подава направо,
 * без да вика Next, когато адресът е без параметри. Продукт с избран цвят или размер (`?tsvyat=…` като единствен
 * параметър) има свой файл под `/_html/v/…`. Всичко друго с параметри (филтри, страници, търсене) се рисува от Next.
 *
 * Маршрутите в Next остават едни и същи със и без параметри. Опитът с отделен вътрешен маршрут за адресите с
 * параметри беше отхвърлен: рутерът на Next в браузъра приема, че един адрес води до една и съща страница
 * независимо от параметрите, и показваше страницата без филтри (DECISIONS.md, „Пробен сайт в Cloudflare Workers“).
 *
 * Чиста функция, без Next и без каталога.
 */
import { sections } from "@/config/sections";

const sectionSlugs = sections.map((s) => s.href.slice(1));
const SAFE_PATH = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;
const SAFE_PART = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,150}$/;

/**
 * Ключът на готовата страница за адреса или null, когато страницата се рисува от Next.
 * Ключът е път без разширение: файлът е `/_html<ключ>.html` (`/_html/index.html` за началната).
 */
export function snapshotKey(pathname: string, params: URLSearchParams): string | null {
  if (!SAFE_PATH.test(pathname) || pathname.includes("..")) return null;
  // вътрешното място на страниците с избран цвят не е адрес на сайта
  if (pathname === "/v" || pathname.startsWith("/v/")) return null;
  const keys = [...new Set(params.keys())];
  if (!keys.length) return pathname === "/" ? "/index" : pathname;
  const parts = pathname.split("/");
  const tsvyat = params.getAll("tsvyat");
  if (keys.length === 1 && keys[0] === "tsvyat" && tsvyat.length === 1 && SAFE_PART.test(tsvyat[0]) && !tsvyat[0].includes("..") && parts.length === 4 && sectionSlugs.includes(parts[1])) {
    return `/v${pathname}/${tsvyat[0]}`;
  }
  return null;
}

/** Пътят на файла сред статичните файлове */
export const snapshotFile = (key: string) => `/_html${key}.html`;
