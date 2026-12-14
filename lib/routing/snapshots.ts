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
 * - Първите две стъпки на помощника за избор (`?pomeshtenie=…` и `&vid=…`) също имат свой файл под `/q/…`.
 * - Страниците, които сървърът рисува според адреса (сравнение, споделен проект, печат, помощникът с избор), остават
 *   за Next, когато имат параметри: SERVER_PARAM_ROUTES.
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

/** Страниците, които сървърът рисува според параметрите в адреса: с параметри са за Next */
export const SERVER_PARAM_ROUTES = new Set(["/sravnenie", "/moyata-staya", "/moyata-staya/pechat", "/konfigurator-vrati/pechat", "/pomoshtnik"]);
/** Помощникът за избор: стъпките „помещение“ и „помещение + вид“ имат готови страници; с вкус, бюджет и нужди рисува Next */
const FINDER_STEP = new Set(["pomeshtenie", "vid"]);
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
  if (pathname === "/pomoshtnik" && keys.every((key) => FINDER_STEP.has(key))) {
    const room = params.get("pomeshtenie") ?? "";
    const kind = params.get("vid") ?? "";
    if (!SAFE_PART.test(room) || (kind && !SAFE_PART.test(kind)) || params.getAll("pomeshtenie").length > 1 || params.getAll("vid").length > 1) return null;
    return `/q/pomoshtnik/${room}/${kind || "-"}`;
  }
  if (SERVER_PARAM_ROUTES.has(pathname)) return null;
  return pathname === "/" ? "/index" : pathname;
}

/** Пътят на файла сред статичните файлове */
export const snapshotFile = (key: string) => `/_html${key}.html`;
/** Пътят на данните за преход към същата страница (RSC) сред статичните файлове */
export const snapshotDataFile = (key: string) => `/_rsc${key}.rsc`;
