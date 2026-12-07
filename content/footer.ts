import { sections } from "@/config/sections";

/**
 * Долната част на сайта (шести кръг, DESIGN.md). Адресът, телефонът и работното време идват от content/site.ts,
 * марките от content/brands.ts; тук са само надписите и връзките.
 */
export const footerText = {
  doorsLabel: "Откъде да започнете",
  doors: [
    { id: "try", title: "Визуализатор", text: "Пробвайте под или стена върху снимка на Вашата стая.", href: "/vizualizator" },
    { id: "helper", title: "Помощник за избор", text: "Изберете стаята и какво сменяте. Получавате кратък списък.", href: "/pomoshtnik" },
    { id: "inquiry", title: "Запитване за оферта", text: "Изпратете ни размерите и какво Ви харесва.", href: "/zapitvane" },
  ],
  showroom: { label: "Шоурум", map: "Отворете в картата", hours: "Работно време", phone: "Телефон", mail: "Имейл", visit: "Планирайте посещение", visitHref: "/shourum" },
  brands: "Марките, с които работим",
  columns: [
    {
      title: "Каталог",
      links: [
        ...sections.filter((s) => s.id !== "pro").map((s) => ({ label: s.label, href: s.href })),
        { label: "Всички продукти", href: "/produkti" },
        { label: "Промоции", href: "/kategorii/promotsii" },
      ],
    },
    {
      title: "За ремонта",
      links: [
        { label: "Помещения", href: "/pomeshtenia" },
        { label: "Визуализатор", href: "/vizualizator" },
        { label: "Помощник за избор", href: "/pomoshtnik" },
        { label: "Услуги", href: "/uslugi" },
        { label: "Блог", href: "/blog" },
      ],
    },
    {
      title: "Фирмата",
      links: [
        { label: "За нас", href: "/za-nas" },
        { label: "Шоурум", href: "/shourum" },
        { label: "Контакти", href: "/kontakti" },
        { label: "Работи с нас", href: "/stranitsi/raboti-s-nas" },
        { label: "За професионалисти", href: "/za-profesionalisti" },
      ],
    },
  ],
} as const;
