/**
 * Имейлите от сайта (DECISIONS.md № 36–38, docs/plans/email-plan.md): адресите по подразбиране, текстовете на
 * писмото до екипа и надписите в панела. Копието до клиента е в content/customer-copy.ts.
 *
 * Адресите са ВРЕМЕННИ, докато собственикът ги потвърди. Всеки от тях може да се смени с настройка (`MAIL_*`,
 * `.env.example`), без промяна в кода.
 */
import { site } from "@/content/site";
import type { CallbackTime } from "@/lib/inquiries/types";

export const mailDefaults = {
  from: { email: "sait@m2-bg.com", name: "Сайт М2 Флорингс" },
  /** отговорът на клиента на копието */
  replyTo: { email: "office@m2-bg.com", name: "М2 Флорингс" },
  /** запитванията: там, където отиват и досега */
  staffTo: site.inquiryEmail.default,
  staffToPro: site.inquiryEmail.pro,
  /** единственият адрес, на който писмата тръгват наистина; на всеки друг е режим за проба */
  liveOrigin: "https://m2-bg.com",
  /** копия до един адрес за един ден (Europe/Sofia) */
  perAddressPerDay: 3,
  /** копия до клиенти общо за един ден */
  perDay: 150,
} as const;

/** Писмото до екипа за ново запитване */
export const staffMailText = {
  subject: (number: string, source: string, name: string) => `${number} · ${source}${name ? ` · ${name}` : ""}`,
  intro: "Ново запитване от сайта.",
  number: "Номер",
  source: "Откъде",
  name: "Име",
  phone: "Телефон",
  email: "Имейл",
  noEmail: "няма",
  preferred: "Предпочита",
  preferredLabel: { phone: "телефон", email: "имейл" } as Record<string, string>,
  callbackTime: "Удобно време",
  callbackTimeLabel: { morning: "сутрин, до 12 ч.", afternoon: "следобед, от 12 до 17 ч.", evening: "след 17 ч." } satisfies Record<CallbackTime, string>,
  visitDate: "Кога мисли да дойде",
  visitNote: "Проверете дали мострите са изложени и потвърдете на клиента.",
  area: "Квадратура",
  room: "Стая от визуализатора",
  pictures: "Картинки от визуализатора",
  page: "Изпратено от",
  pro: "За професионалисти",
  items: "Продукти",
  noItems: "Без продукти.",
  unverified: "не е намерен в каталога",
  code: "код",
  message: "Съобщение от клиента",
  replyHint: "„Отговор“ на това писмо отива направо при клиента.",
  noReplyHint: "Клиентът не е оставил имейл: отговорете по телефона.",
  /** врата от конфигуратора: редовете ѝ са под реда на продукта */
  door: {
    open: "Отвори конфигурацията",
    codes: "Символи на производителя",
    code: "код",
    priceShown: { total: "Клиентът е видял ориентировъчна обща цена на сайта.", partial: "Клиентът е видял цени само за част от редовете, без обща цена.", hidden: "Клиентът не е видял цени на сайта." } as Record<string, string>,
    demo: "Конфигурацията е по демо данни с измислени цени.",
  },
  testMark: "[ПРОБА]",
  test: (intended: string) => `[ПРОБА] за: ${intended} · `,
} as const;

/** Надписите в панела, при запитването */
export const mailAdminText = {
  title: "Имейли",
  kinds: { staff: "Писмо до екипа", customer: "Копие до клиента" },
  none: "Няма запис: запитването е от преди изпращането на имейли.",
  sent: (to: string) => `Изпратен до ${to}`,
  notSent: "Имейлът не е изпратен",
  pending: "Изпраща се",
  failed: "грешка при изпращането",
  reasons: {
    no_email: "клиентът не е оставил имейл",
    disabled: "изпращането не е включено (няма ключ за Brevo)",
    price_guard: "в текста има знак за цена, затова копието е спряно",
    address_limit: "до този адрес вече има 3 копия днес",
    daily_limit: "достигнат е дневният таван от 150 копия",
    test_no_allowlist: "режим за проба без адреси за проби",
  },
  provider: "Доставчик",
  test: "Режим за проба: писмото е отишло на адрес на екипа, не на истинския получател.",
} as const;
