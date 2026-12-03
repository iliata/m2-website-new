/**
 * Основните данни за фирмата и действията на сайта (CLAUDE.md, правило 1).
 * Източник: data/pages.json („За контакти“, „За нас“). Липсващото остава празно — не се измисля.
 */
export const site = {
  name: "М2 Флорингс",
  oldSite: "https://m2-bg.com",
  /**
   * Адресът на новия сайт за canonical, sitemap и разметката. Старите адреси се пренасочват (301) към новите на
   * същия домейн, затова е m2-bg.com; сменя се с NEXT_PUBLIC_SITE_URL (Фаза 6).
   */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://m2-bg.com",
  showroom: {
    city: "София",
    address: "бул. Симеоновско шосе 120",
    /** Работно време от „За контакти“ на стария сайт */
    hours: [
      { days: "Пн–Пт", time: "09:00–18:30" },
      { days: "Сб", time: "10:00–16:00" },
      { days: "Нд", time: "почивен ден" },
    ],
    mapUrl: "https://www.google.com/maps/search/?api=1&query=%D0%B1%D1%83%D0%BB.+%D0%A1%D0%B8%D0%BC%D0%B5%D0%BE%D0%BD%D0%BE%D0%B2%D1%81%D0%BA%D0%BE+%D1%88%D0%BE%D1%81%D0%B5+120+%D0%A1%D0%BE%D1%84%D0%B8%D1%8F",
  },
  phone: { display: "+359 885 28 10 01", href: "tel:+359885281001" },
  inquiryEmail: { default: "office@m2-bg.com", pro: "contract@m2-bg.com" },
  /** Кратко описание — от „За нас“ и „Услуги“ */
  /** Годината в долната част */
  copyrightYear: 2026,
  tagline: "Подове, стени, врати и баня от директен вносител. Със складове в София и собствени монтажни екипи.",
} as const;

/** Работното време в един ред: „Пн–Пт 09:00–18:30 · Сб 10:00–16:00“ (без почивния ден). */
export const hoursShort = site.showroom.hours
  .filter((h) => h.time !== "почивен ден")
  .map((h) => `${h.days} ${h.time}`)
  .join(" · ");

/** Действията по важност: шоурум → телефон → запитване */
export const actions = {
  showroom: { label: "Запишете посещение", href: "/shourum" },
  directions: { label: "Как да стигнете", href: site.showroom.mapUrl },
  phone: { label: "Обадете се", href: site.phone.href },
  inquiry: { label: "Изпратете запитване", href: "/zapitvane" },
} as const;
