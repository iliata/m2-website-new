/**
 * Съдържанието на сайта, което се управлява от панела (етап 4): началната страница, страниците, въпросите, блогът,
 * обектите с работното време, фирмените факти, SEO и пренасочванията. Типовете са едни и същи за публичния сайт,
 * за панела и за бъдещата база (`content_block`, `page`, `post`, `location`, `company_fact`, `seo_meta`, `redirect`).
 * Без React, без Next и без `server-only`: ползват се и в браузъра (работното време), и в тестовете.
 */

export interface LinkTarget {
  label: string;
  href: string;
}

export interface ImageRef {
  src: string;
  alt: string;
}

/* ───────────────────────── Началната страница: фиксираните блокове под първия екран ───────────────────────── */

export interface HomeBlocks {
  materials: { label: string; title: string[]; text: string; link: LinkTarget };
  try: { label: string; title: string[]; text: string; action: LinkTarget };
  rooms: { label: string; title: string[]; text: string };
  /** избраните серии (адреси на серии); празно = промоциите се избират сами, както досега */
  offers: { label: string; title: string[]; link: LinkTarget; series: string[] };
  /** незадължителен банер: празен = не се показва */
  banner: { label: string; title: string[]; text: string; image: ImageRef | null; action: LinkTarget | null };
  /** „Вдъхновение“: незадължителен; без заглавие или без цел не се показва */
  story: { label: string; title: string[]; text: string; image: ImageRef | null; action: LinkTarget | null };
  visit: { label: string; title: string[]; text: string; action: LinkTarget; image: ImageRef };
}

export type HomeBlockId = keyof HomeBlocks;
export const HOME_BLOCKS: readonly HomeBlockId[] = ["materials", "try", "rooms", "offers", "banner", "story", "visit"];
/** блоковете, които се скриват, когато са празни */
export const OPTIONAL_BLOCKS: readonly HomeBlockId[] = ["banner", "story"];

/* ───────────────────────── Страници и въпроси ───────────────────────── */

export interface Phone {
  href: string;
  display: string;
  person: string | null;
}

export interface PageSection {
  id: string;
  title: string;
  /** HTML за текстовите страници; обикновен текст за стъпките на „Шоурум“ */
  body: string;
  /** група (на „Контакти“: „Офис и отдели“) */
  group?: string;
  link?: LinkTarget | null;
  /** само за отделите на „Контакти“ */
  phones?: Phone[];
  emails?: string[];
}

export interface PageDoc {
  label: string;
  title: string[];
  lead: string;
  /** HTML */
  intro: string;
  sections: PageSection[];
}

/** Страниците, които панелът управлява. Правните са отделно (публикува само собственикът). */
export type PageId = "za-nas" | "uslugi" | "kontakti" | "shourum" | "raboti-s-nas" | "obshti-uslovia" | "politika-za-poveritelnost";
export const PAGE_IDS: readonly PageId[] = ["za-nas", "uslugi", "kontakti", "shourum", "raboti-s-nas", "obshti-uslovia", "politika-za-poveritelnost"];
export const LEGAL_PAGES: readonly PageId[] = ["obshti-uslovia", "politika-za-poveritelnost"];
export const pagePath: Record<PageId, string> = {
  "za-nas": "/za-nas",
  uslugi: "/uslugi",
  kontakti: "/kontakti",
  shourum: "/shourum",
  "raboti-s-nas": "/stranitsi/raboti-s-nas",
  "obshti-uslovia": "/obshti-uslovia",
  "politika-za-poveritelnost": "/politika-za-poveritelnost",
};

/** Страниците, на които има място за въпроси и отговори */
export const FAQ_PAGES: readonly PageId[] = ["uslugi", "raboti-s-nas", "shourum", "kontakti", "za-nas"];

export interface FaqItem {
  id: string;
  page: PageId;
  q: string;
  /** HTML */
  a: string;
}

export interface FaqDoc {
  /** редът в масива е редът на сайта (за всяка страница поотделно) */
  items: FaqItem[];
}

/* ───────────────────────── Блог ───────────────────────── */

export interface PostDoc {
  id: string;
  slug: string;
  title: string;
  /** увод (на сайта: темата в списъка и описанието за Google, ако няма отделно) */
  excerpt: string;
  /** HTML */
  body: string;
  image: string | null;
  imageAlt: string;
  /** датата под заглавието, ГГГГ-ММ-ДД */
  date: string;
  /** кога излиза на сайта (ISO, UTC); до тогава е „Насрочена“ */
  publishAt: string;
  seoTitle: string;
  seoDescription: string;
  /** редът сред статиите с една дата (внесените пазят реда от стария сайт) */
  order: number;
  /** махната от сайта (адресът ѝ вече води към блога) */
  archived: boolean;
}

/* ───────────────────────── Обекти и работно време ───────────────────────── */

export type LocationId = "showroom" | "warehouse" | "office";
export const LOCATION_IDS: readonly LocationId[] = ["showroom", "warehouse", "office"];

export interface DayHours {
  /** „09:00“ */
  open: string;
  close: string;
}

/** 0 = неделя … 6 = събота; null = почивен ден */
export type Week = (DayHours | null)[];

export interface DateException {
  /** ГГГГ-ММ-ДД по софийско време */
  date: string;
  closed: boolean;
  open: string | null;
  close: string | null;
  /** причината, вижда се само в панела („Национален празник“) */
  note: string;
}

export interface Location {
  id: LocationId;
  /** името в „Контакти“ („Представителен шоурум“) */
  name: string;
  /** групата в „Контакти“ („Магазини и складове“) */
  group: string;
  city: string;
  /** без града */
  address: string;
  /** ориентир („срещу бензиностанция Петрол“) */
  landmark: string;
  phones: Phone[];
  emails: string[];
  mapUrl: string;
  week: Week;
  /** в „Контакти“: да се изписват ли и почивните дни */
  showClosedDays: boolean;
  exceptions: DateException[];
}

/* ───────────────────────── Как да ни намерите (към обект) ───────────────────────── */

export type VisitNoteId = "entrance" | "parking" | "route";
export const VISIT_NOTE_IDS: readonly VisitNoteId[] = ["entrance", "parking", "route"];

/** Една бележка за посещението: текст и потвърждение от собственика (като фирмените факти) */
export interface VisitNote {
  text: string;
  /** без потвърждение не излиза на сайта */
  confirmed: boolean;
}

/**
 * Практичното за посещение на обекта: как се влиза, къде се паркира, как се стига. Отделен запис от обекта
 * (`visit:showroom`), защото го публикува само собственикът; седмичният график остава за редактора. Всичко е
 * по желание: празно или непотвърдено не се показва.
 */
export interface VisitDoc {
  entrance: VisitNote;
  parking: VisitNote;
  /** градски транспорт или път с кола */
  route: VisitNote;
  /** истински снимки от обекта, с текст за незрящи */
  photos: ImageRef[];
  photosConfirmed: boolean;
}

/* ───────────────────────── Фирмени факти ───────────────────────── */

export type FactId = "founded" | "projects" | "showroomArea";
export const FACT_IDS: readonly FactId[] = ["founded", "projects", "showroomArea"];

export interface CompanyFact {
  id: FactId;
  value: string;
  unit: string;
  /** собственикът потвърждава, че числото е вярно; без потвърждение не излиза на сайта */
  confirmed: boolean;
}

export interface FactsDoc {
  items: CompanyFact[];
  /** кратки бележки на продуктовите страници; празно = текстът по подразбиране (content/catalog.ts) */
  notes?: { delivery: string };
}

/* ───────────────────────── SEO и пренасочвания ───────────────────────── */

export interface SeoDoc {
  title: string;
  description: string;
}

export interface RedirectDoc {
  from: string;
  /** null = записано решение: няма нова страница */
  to: string | null;
  decision: string;
}

/* ───────────────────────── Публикуваният образ ───────────────────────── */

export interface PublishedContent {
  format: 1;
  /** по ключ на записа: "home", "page:uslugi", "faq", "post:<id>", "location:showroom", "visit:showroom", "facts", "seo:/uslugi" */
  docs: Record<string, unknown>;
}

export interface PublishedRedirects {
  format: 1;
  redirects: RedirectDoc[];
}

export const emptyContent = (): PublishedContent => ({ format: 1, docs: {} });
export const emptyRedirects = (): PublishedRedirects => ({ format: 1, redirects: [] });

/** Ключовете на записите */
export const keys = {
  home: "home",
  page: (id: PageId) => `page:${id}`,
  faq: "faq",
  post: (id: string) => `post:${id}`,
  location: (id: LocationId) => `location:${id}`,
  visit: (id: LocationId) => `visit:${id}`,
  facts: "facts",
  seo: (path: string) => `seo:${path}`,
  redirect: (from: string) => `redirect:${from}`,
} as const;
