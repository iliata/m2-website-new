/**
 * Шестте раздела на сайта, в реда от заданието.
 *
 * Тук са: id, име, адрес и снимка. Цветовете НЕ са тук: те са в styles/tokens.css.
 * Името и редът се сменят тук; всяка промяна на облика → запис в DESIGN.md.
 */

export type SectionId = "floors" | "walls" | "doors" | "bath" | "outdoor" | "pro";

export interface SectionConfig {
  id: SectionId;
  /** Име в менюто и в „Какво търсите?“ */
  label: string;
  /** Адрес на новия сайт (латиница, DECISIONS.md, решение 4) */
  href: string;
  /** Временна снимка от макета (public/img/sections); null — още няма снимка */
  image: { src: string; alt: string } | null;
}

export const sections: SectionConfig[] = [
  {
    id: "floors",
    label: "Подове",
    href: "/podove",
    image: { src: "/img/sections/floors.webp", alt: "Светъл дървен под в хол" },
  },
  {
    id: "walls",
    label: "Стени",
    href: "/steni",
    image: { src: "/img/sections/walls.webp", alt: "Стена с дървени ламели" },
  },
  {
    id: "doors",
    label: "Врати",
    href: "/vrati",
    image: { src: "/img/sections/doors.webp", alt: "Интериорна врата" },
  },
  {
    id: "bath",
    label: "Баня",
    href: "/banya",
    image: { src: "/img/sections/bath.webp", alt: "Баня с плочки и мивка" },
  },
  {
    id: "outdoor",
    label: "Навън",
    href: "/navan",
    image: { src: "/img/sections/outdoor.webp", alt: "Тераса с дървен декинг" },
  },
  {
    id: "pro",
    label: "За професионалисти",
    href: "/za-profesionalisti",
    // В макета има само 5 снимки за разделите; снимка за този раздел ще дойде отделно.
    image: null,
  },
];

export const getSection = (id: SectionId): SectionConfig => {
  const section = sections.find((s) => s.id === id);
  if (!section) throw new Error(`Непознат раздел: ${id}`);
  return section;
};
