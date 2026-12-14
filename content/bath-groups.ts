/**
 * Как се показват категориите на Баня (решение № 128). Самите категории, имената и адресите им са точно тези на
 * стария сайт (правило № 88) и идват от каталога; тук е само подредбата им в няколко ясни групи за менюто,
 * страницата на раздела и страниците на подкатегориите. Всяка категория е в точно една група
 * (`content/bath-groups.test.ts`).
 */
export interface BathGroup {
  id: string;
  title: string;
  /** едно изречение под заглавието на картата */
  note: string;
  /** адресните имена (slug) на категориите от каталога, в реда на стария сайт */
  categories: string[];
}

export const bathGroups: BathGroup[] = [
  { id: "plochki", title: "Плочки", note: "За пода и стените на банята.", categories: ["plochki-granitogres-i-fayans"] },
  {
    id: "toaletna-i-mivka",
    title: "Тоалетна и мивка",
    note: "Чинии, казанчета, бидета и умивалници.",
    categories: ["toaletni-chinii", "kazancheta-i-strukturi", "chasti-za-vgrazhdane", "sedalki-i-kapatsi", "bideta", "pisoari", "umivalnitsi"],
  },
  {
    id: "dush-i-vana",
    title: "Душ и вана",
    note: "Смесители, душове, вани и кабини.",
    categories: ["smesiteli", "dushove-i-dush-sistemi", "vani", "paravani-i-dush-kabini"],
  },
  {
    id: "mebeli-i-aksesoari",
    title: "Мебели и аксесоари",
    note: "Обзавеждане, дребни неща и части.",
    categories: ["mebeli", "aksesoari", "sifoni", "rezervni-chasti"],
  },
  { id: "promo", title: "Промо комплекти и други", note: "Готови комплекти и всичко останало.", categories: ["promo-komplekti", "drugi"] },
];

export const bathGroupText = {
  heading: "Какво търсите за банята",
  nav: "Категории в Баня",
  /** на страницата на подкатегория: връзката обратно към всички групи */
  all: "Всички категории",
  /** категорията над подкатегориите, със собствена страница */
  parent: (name: string) => `Всичко в „${name}“`,
};

export const bathGroupOf = (slug: string): BathGroup | undefined => bathGroups.find((group) => group.categories.includes(slug));
