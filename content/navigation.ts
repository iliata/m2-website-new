/** Менюто и връзките в долната част. Разделите идват от config/sections.ts. */

export const mainNav = {
  /** „Продукти“ отваря падащо меню с шестте раздела */
  products: { label: "Продукти", href: "/produkti" },
  links: [
    { label: "По вид обект", href: "/obekti" },
    { label: "Визуализатор", href: "/vizualizator" },
    { label: "Шоурум", href: "/shourum" },
  ],
  search: { label: "Търсене", placeholder: "Например: под за кухня, бяла врата", action: "/tarsene", submit: "Търсете" },
  myRoom: { label: "Моят проект", href: "/moyata-staya", aria: "Моят проект, избрани продукти по стаи" },
  menu: { open: "Меню", close: "Затворете менюто" },
  allProducts: "Всички продукти",
} as const;

/** Лентата долу на телефон (преглед К4): водещото действие е посещението, после телефонът (правило 1) */
export const mobileBar = {
  label: "Бързи действия",
  showroom: { label: "Към шоурума", href: "/shourum" },
  phone: { label: "Обадете се" },
} as const;

/** Колоните в долната част. Услугите са от „Услуги“ на стария сайт. */
export const footerColumns = [
  {
    title: "Услуги",
    links: [
      { label: "Монтаж", href: "/uslugi#montazh" },
      { label: "Доставка", href: "/uslugi#dostavka" },
      { label: "Оглед и измерване", href: "/uslugi#ogled" },
      { label: "3D проект на баня", href: "/uslugi#3d-banya" },
    ],
  },
  {
    title: "Фирмата",
    links: [
      { label: "За нас", href: "/za-nas" },
      { label: "По вид обект", href: "/obekti" },
      { label: "Блог", href: "/blog" },
      { label: "Контакти", href: "/kontakti" },
    ],
  },
] as const;

export const legalLinks = [
  { label: "Политика за поверителност", href: "/politika-za-poveritelnost" },
  { label: "Общи условия", href: "/obshti-uslovia" },
] as const;
