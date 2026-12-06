import { permanentRedirect } from "next/navigation";

/**
 * /kategorii сам по себе няма страница (има /kategorii/promotsii и /kategorii/razprodazhba). Посетител, който
 * съкрати адреса или стигне до него от стара връзка, отива в целия каталог вместо на 404 (преглед r4, №5).
 */
export default function CategoriesIndex() {
  permanentRedirect("/produkti");
}
