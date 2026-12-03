/**
 * Основните данни за фирмата и действията на сайта (CLAUDE.md, правило 1).
 * Липсващото (напр. работно време) остава празно — не се измисля.
 */
export const site = {
  name: "М2 Флорингс",
  oldSite: "https://m2-bg.com",
  showroom: {
    city: "София",
    address: "бул. Симеоновско шосе 120",
    /** Работното време още не е потвърдено от данните */
    hours: null as string | null,
  },
  phone: { display: "+359 885 28 10 01", href: "tel:+359885281001" },
  inquiryEmail: { default: "office@m2-bg.com", pro: "contract@m2-bg.com" },
} as const;

/** Действията по важност: шоурум → телефон → запитване */
export const actions = {
  showroom: { label: "Посетете шоурума", href: "/showroom" },
  phone: { label: "Обадете се", href: site.phone.href },
  inquiry: { label: "Изпратете запитване", href: "/zapitvane" },
} as const;
