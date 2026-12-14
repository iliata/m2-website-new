/**
 * Правата като данни (спецификацията §7, ADMIN_PLAN.md §6.3). Менюто и всички проверки на сървъра четат само този
 * файл. Когато дойде истинският вход, таблицата остава същата; базата я повтаря с RLS (`app.has_role`).
 */
import type { Role } from "./types";

export type Permission =
  | "dashboard.view"
  | "inquiries.read"
  | "inquiries.work"
  | "agent.status"
  | "audit.read"
  | "catalog.read"
  | "catalog.edit"
  | "promotions.manage"
  | "doors.manage"
  | "catalog.review"
  | "visualizer.stop"
  | "visualizer.brand"
  | "content.read"
  | "content.edit"
  | "legal.publish"
  | "facts.publish"
  | "redirects.read"
  | "redirects.propose"
  | "redirects.publish";

const matrix: Record<Permission, readonly Role[]> = {
  "dashboard.view": ["owner", "sales", "editor"],
  // запитванията: собственикът всичко, продажбите виждат и обработват, редакторът нищо (§7)
  "inquiries.read": ["owner", "sales"],
  "inquiries.work": ["owner", "sales"],
  // състоянието на агента „Сийка“ (версия, архив, разход, грешки): само собственикът (DECISIONS.md, M4)
  "agent.status": ["owner"],
  "audit.read": ["owner"],
  // каталогът: всички четат; продукти, снимки, текстове и филтри се редактират и публикуват от собственика и редактора (§7)
  "catalog.read": ["owner", "sales", "editor"],
  "catalog.edit": ["owner", "editor"],
  // промоциите: само собственикът; редакторът и продажбите четат (§7)
  "promotions.manage": ["owner"],
  // данните на конфигуратора на врати (ценова листа и съвместимост): качва и публикува само собственикът
  "doors.manage": ["owner"],
  // прегледът на Баня (кой продукт в коя подкатегория е): решава само собственикът, категориите са негово правило (№ 88)
  "catalog.review": ["owner"],
  // визуализаторът: редакторът спира и връща пробването; ограничението на марка се маха само от собственика (§5)
  "visualizer.stop": ["owner", "editor"],
  "visualizer.brand": ["owner"],
  // съдържанието (§7): редакторът редактира и публикува страници, блог, въпроси, работно време и SEO текстове;
  // продажбите само четат публикуваното
  "content.read": ["owner", "sales", "editor"],
  "content.edit": ["owner", "editor"],
  // правните текстове, фирмените факти и пренасочванията: редакторът предлага (чернова), публикува само собственикът
  "legal.publish": ["owner"],
  "facts.publish": ["owner"],
  "redirects.read": ["owner", "editor"],
  "redirects.propose": ["owner", "editor"],
  "redirects.publish": ["owner"],
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && matrix[permission].includes(role);
}

/** Само за тестовете: цялата таблица */
export const permissionMatrix = matrix;

/* ───────────────────────── Менюто (спецификацията §4) ───────────────────────── */

export interface NavLeaf {
  id: string;
  label: string;
  href: string;
  roles: readonly Role[];
  /** готов ли е екранът; иначе „Предстои“ */
  built: boolean;
  /** в кой етап на ADMIN_PLAN.md идва */
  stage?: string;
  /** какво ще прави (от таблицата в §4 на спецификацията) */
  about?: string;
}

export interface NavSection {
  id: string;
  label: string;
  /** раздел без подраздели води направо */
  href?: string;
  roles?: readonly Role[];
  built?: boolean;
  children?: NavLeaf[];
}

const all: readonly Role[] = ["owner", "sales", "editor"];
const team: readonly Role[] = ["owner", "sales"];
const owner: readonly Role[] = ["owner"];
const ownerEditor: readonly Role[] = ["owner", "editor"];

export const nav: NavSection[] = [
  { id: "nachalo", label: "Начало", href: "/admin", roles: all, built: true },
  // единственият списък със запитвания: тези от формите на сайта (lib/inquiries); старият адрес /admin/zapitvania пренасочва тук
  { id: "zapitvania", label: "Запитвания", href: "/admin/agent/zapitvania", roles: team, built: true },
  {
    id: "agent",
    label: "Агент „Сийка“",
    children: [
      { id: "agent-sastoyanie", label: "Състояние на агента", href: "/admin/agent/sastoyanie", roles: owner, built: true, stage: "M4" },
    ],
  },
  {
    id: "katalog",
    label: "Каталог",
    children: [
      { id: "serii", label: "Серии и варианти", href: "/admin/katalog/serii", roles: all, built: true, stage: "етап 3",
        about: "Списък по серия: марка, категория, брой варианти, видимост и пропуски. Точен код отваря варианта." },
      { id: "kategorii", label: "Категории и филтри", href: "/admin/katalog/kategorii", roles: all, built: false, stage: "етап 3",
        about: "Дървото по Подове, Стени, Врати, Баня, Навън: име, адрес, характеристики за филтрите, подредба." },
      { id: "tseni", label: "Цени и промоции", href: "/admin/katalog/tseni", roles: all, built: true, stage: "етап 3",
        about: "Базовата цена идва от Gensoft и е само за четене. Промоционална цена с начало и край." },
      { id: "vrati", label: "Конфигуратор на врати", href: "/admin/katalog/vrati", roles: ["owner"], built: true, stage: "врати D3",
        about: "Данните на конфигуратора: колекции, опции, съвместимост и ценова листа. Качване от таблици, преглед какво липсва и публикуване." },
      { id: "banya-pregled", label: "Преглед на Баня", href: "/admin/katalog/banya-pregled", roles: ["owner"], built: true, stage: "намиране",
        about: "Продуктите от „Санитарен фаянс“ без подкатегория и тези, чието име сочи друга. Приемате предложението или избирате категория." },
      { id: "kolektsii", label: "Колекции", href: "/admin/katalog/kolektsii", roles: ["owner"], built: true, stage: "колекции",
        about: "Продуктите от Баня, за които правилата не намират колекция с доказателство. Избирате колекция или казвате, че няма." },
      { id: "kachestvo", label: "Качество", href: "/admin/katalog/kachestvo", roles: all, built: true, stage: "етап 3",
        about: "Продуктите без цена, снимка, етикет или характеристики. „Поправи следващия“ отваря нужното поле." },
      { id: "sinhron", label: "Синхрон с Gensoft", href: "/admin/katalog/sinhron", roles: all, built: false, stage: "етап 3 и 5",
        about: "Последен синхрон, нови, променени и спрени продукти, грешки. Преглед на разликите преди зареждане." },
    ],
  },
  {
    id: "vizualizator",
    label: "Визуализатор",
    children: [
      { id: "probvane", label: "Продукти за пробване", href: "/admin/vizualizator/produkti", roles: all, built: true, stage: "етап 3",
        about: "Кои продукти могат да се пробват и защо. „Спри пробването“ действа веднага." },
      { id: "stai", label: "Примерни стаи", href: "/admin/vizualizator/stai", roles: all, built: false, stage: "етап 5",
        about: "Проверените снимки на стаи, в които клиентите пробват продуктите." },
    ],
  },
  {
    id: "sadarzhanie",
    label: "Съдържание",
    children: [
      { id: "nachalna", label: "Начална страница", href: "/admin/sadarzhanie/nachalna", roles: all, built: true, stage: "етап 4",
        about: "Фиксираните блокове с избор на серии, банер, снимка и текст на бутона. Преглед за телефон и компютър." },
      { id: "stranitsi", label: "Страници и въпроси", href: "/admin/sadarzhanie/stranitsi", roles: all, built: true, stage: "етап 4",
        about: "Чернова, преглед, публикуване и връщане на предишна версия." },
      { id: "blog", label: "Блог", href: "/admin/sadarzhanie/blog", roles: all, built: true, stage: "етап 4",
        about: "Статии: заглавие, адрес, увод, текст, снимка и полета за Google." },
      { id: "obekti", label: "Обекти и работно време", href: "/admin/sadarzhanie/obekti", roles: all, built: true, stage: "етап 4",
        about: "Шоурум, склад и офис: адрес, телефон, седмичен график и изключения за конкретни дати." },
    ],
  },
  {
    id: "seo",
    label: "SEO",
    children: [
      { id: "zaglavia", label: "Заглавия и описания", href: "/admin/seo/zaglavia", roles: ownerEditor, built: true, stage: "етап 4",
        about: "Заглавие и описание за Google за всяка страница, раздел и категория, с преглед как изглежда в търсенето." },
      { id: "adresi", label: "Адреси и пренасочвания", href: "/admin/seo/adresi", roles: ownerEditor, built: true, stage: "етап 4",
        about: "Таблица „Стар адрес → нова страница“ със статус. Редакторът предлага, собственикът публикува." },
      { id: "karta", label: "Карта на сайта", href: "/admin/seo/karta", roles: ownerEditor, built: true, stage: "етап 4",
        about: "Състоянието на картата на сайта: само публичните адреси." },
    ],
  },
  {
    id: "nastroyki",
    label: "Настройки",
    children: [
      { id: "firma", label: "Фирма и правни текстове", href: "/admin/nastroyki/firma", roles: ownerEditor, built: true, stage: "етап 4",
        about: "Фирмените факти и правните текстове. Празен факт остава скрит на сайта." },
      { id: "izvestia", label: "Известия", href: "/admin/nastroyki/izvestia", roles: owner, built: false, stage: "етап 2",
        about: "Получателите на имейла за ново запитване, по вид запитване (по подразбиране office@m2-bg.com)." },
      { id: "ekip", label: "Екип", href: "/admin/nastroyki/ekip", roles: owner, built: false, stage: "етап 1 (отложен)",
        about: "Покана по имейл, роля, спиране на достъп. Идва с истинския вход." },
      { id: "zhurnal", label: "Журнал", href: "/admin/nastroyki/zhurnal", roles: owner, built: true },
      { id: "agenti", label: "Агенти и одобрения", href: "/admin/nastroyki/agenti", roles: owner, built: false, stage: "етап 6",
        about: "Ключ за всеки агент, опашка с предложенията: кой, какво, защо, преди и след. „Одобри“ или „Отхвърли“." },
    ],
  },
];

const leafAllows = (leaf: NavLeaf, role: Role) => leaf.roles.includes(role);

/** Менюто за роля: само разделите и подразделите, до които има достъп */
export function navFor(role: Role): NavSection[] {
  const out: NavSection[] = [];
  for (const s of nav) {
    if (s.children) {
      const children = s.children.filter((c) => leafAllows(c, role));
      if (children.length) out.push({ ...s, children });
    } else if (s.roles?.includes(role)) out.push(s);
  }
  return out;
}

/** Подраздел по адрес (за страниците „Предстои“) */
export function leafByHref(href: string): { section: NavSection; leaf: NavLeaf } | null {
  for (const s of nav) for (const leaf of s.children ?? []) if (leaf.href === href) return { section: s, leaf };
  return null;
}
