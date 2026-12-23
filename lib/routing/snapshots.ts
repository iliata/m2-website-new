/**
 * Готовите страници на пробния сайт в Cloudflare (cloudflare/worker.ts, scripts/cf-build.mjs).
 *
 * Правило (DECISIONS.md № 146): сайтът е на безплатния план, затова публичните страници не харчат процесорно време
 * на Worker-а. При сборката всяка публична страница се записва два пъти: като готов HTML под `/_html/…` и като
 * данни за преход между страници (RSC) под `/_rsc/…`. Worker-ът само ги подава, без да вика Next.
 *
 * - Адрес без параметри: файлът на страницата.
 * - Параметрите, които сървърът не чете (филтри, подредба, търсене, `utm_…`, `fbclid`), не сменят файла: изборът се
 *   прилага в браузъра (решения № 131, 132).
 * - Продукт с избран цвят или размер (`?tsvyat=…`) има свой файл под `/v/…`.
 * - „Промоции“ и „Разпродажба“ по раздел и страница (`?razdel=…&stranitsa=…`) имат свой файл под `/q/…`.
 * - Помощникът за избор има файл под `/q/…` за всяко помещение и за всяка двойка помещение + вид. Вкусът, бюджетът и
 *   условията не сменят файла: браузърът чете готовите подбори (`/idx/finder.….json`).
 * - Сравнението, споделеният проект и двата изгледа за печат са по един файл: изборът от адреса се чете в браузъра
 *   (`/idx/v.….json`). Няма публична страница, която Next да рисува при заявка.
 *
 * Маршрутите в Next остават едни и същи със и без параметри. Опитът с отделен вътрешен маршрут за адресите с
 * параметри беше отхвърлен: рутерът на Next в браузъра приема, че един адрес води до една и съща страница
 * независимо от параметрите, и показваше страницата без филтри (DECISIONS.md, „Пробен сайт в Cloudflare Workers“).
 *
 * Чиста функция, без Next и без каталога.
 */
import { sections } from "@/config/sections";
import { rooms } from "@/content/rooms";
import { kindsForRoom } from "@/lib/catalog/discovery-choice";

const sectionSlugs = sections.map((s) => s.href.slice(1));
const SAFE_PATH = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;
const SAFE_PART = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,150}$/;

/** Не са страници: програмните адреси, панелът, старите адреси и постоянните връзки минават през Next */
const NOT_PAGES = /^\/(?:api|admin|bg|p|idx|_next)(?:\/|$)/;
/** „Промоции“ и „Разпродажба“: разделът и страницата са част от ключа */
const OFFERS = /^\/kategorii\/(?:promotsii|razprodazhba)$/;
/** параметрите, които Next и браузърът добавят сами */
const IGNORED = new Set(["_rsc"]);

/**
 * Ключът на готовата страница за адреса или null, когато страницата се рисува от Next.
 * Ключът е път без разширение: файловете са `/_html<ключ>.html` и `/_rsc<ключ>.rsc` (`/index` за началната).
 */
export function snapshotKey(pathname: string, params: URLSearchParams): string | null {
  if (!SAFE_PATH.test(pathname) || pathname.includes("..")) return null;
  // вътрешните места на страниците с параметри не са адреси на сайта
  if (/^\/[vq](?:\/|$)/.test(pathname) || NOT_PAGES.test(pathname)) return null;
  const keys = [...new Set(params.keys())].filter((key) => !IGNORED.has(key));
  if (!keys.length) return pathname === "/" ? "/index" : pathname;
  const parts = pathname.split("/");
  if (keys.includes("tsvyat")) {
    const tsvyat = params.getAll("tsvyat");
    // цвят има само на страницата на продукт; стойност, която не става за част от път, остава за Next
    if (tsvyat.length === 1 && SAFE_PART.test(tsvyat[0]) && !tsvyat[0].includes("..") && parts.length === 4 && sectionSlugs.includes(parts[1])) return `/v${pathname}/${tsvyat[0]}`;
    return null;
  }
  if (OFFERS.test(pathname) && (keys.includes("razdel") || keys.includes("stranitsa"))) {
    const razdel = params.get("razdel") ?? "";
    const page = params.get("stranitsa") ?? "1";
    if ((razdel && !sectionSlugs.includes(razdel)) || !/^[1-9]\d{0,3}$/.test(page)) return null;
    return razdel || page !== "1" ? `/q${pathname}/${razdel || "vsichki"}/${page}` : pathname;
  }
  if (pathname === "/pomoshtnik") {
    // същото четене като на страницата (parseDiscovery): непознато помещение е първата стъпка, непознат вид е втората;
    // старите адреси с тон или условия без вид водят към подовете (навън: към настилките)
    const room = rooms.find((item) => item.id === params.get("pomeshtenie"))?.id;
    if (!room) return pathname;
    const asked = params.get("vid") ?? (params.get("ton") || params.get("nuzhdi") ? (room === "terasa" ? "outdoor" : "floors") : undefined);
    const kind = kindsForRoom(room).find((item) => item === asked);
    return `/q/pomoshtnik/${room}/${kind ?? "-"}`;
  }
  return pathname === "/" ? "/index" : pathname;
}

/** Пътят на файла сред статичните файлове */
export const snapshotFile = (key: string) => `/_html${key}.html`;
/** Пътят на данните за преход към същата страница (RSC) сред статичните файлове */
export const snapshotDataFile = (key: string) => `/_rsc${key}.rsc`;
