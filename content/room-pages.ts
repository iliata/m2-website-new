/**
 * Снимките на помещенията (за помощника и „По вид обект“ → „Дом“). Страниците /pomeshtenia са махнати
 * (DECISIONS.md № 46, № 54); старите адреси водят с 301 към продуктите (content/rooms.ts → roomProductsHref).
 */
import type { RoomId } from "./rooms";

/**
 * Снимката на всяко помещение: снимка на производител от продукт в каталога, изрязана и проверена за надписи и лога
 * (полиране, шести кръг; източниците са в docs/ASSETS.md). `wide` е 16:10 за големите места, `tall` е за картите.
 * Рисуваните стаи от 3D къщата вече не се показват.
 */
export const roomPhotos: Record<RoomId, { wide: string; tall: string; alt: string }> = {
  hol: { wide: "/img/staya/hol-shiroka.webp", tall: "/img/staya/hol.webp", alt: "Светъл хол с бял диван и дъбов паркет на рибена кост" },
  spalnya: { wide: "/img/staya/spalnya-shiroka.webp", tall: "/img/staya/spalnya.webp", alt: "Слънчева спалня с ниско легло и сив дървен под" },
  kuhnya: { wide: "/img/staya/kuhnya-shiroka.webp", tall: "/img/staya/kuhnya.webp", alt: "Кухня с дървен остров, бели шкафове и светъл под" },
  banya: { wide: "/img/staya/banya-shiroka.webp", tall: "/img/staya/banya.webp", alt: "Таванска баня с вана, два умивалника и под с вид на дърво" },
  kabinet: { wide: "/img/staya/kabinet-shiroka.webp", tall: "/img/staya/kabinet.webp", alt: "Работен кът с бюро пред тъмна стена и под на квадрати" },
  koridor: { wide: "/img/staya/koridor-shiroka.webp", tall: "/img/staya/koridor.webp", alt: "Коридор със стълбище и светъл паркет на рибена кост" },
  terasa: { wide: "/img/staya/terasa-shiroka.webp", tall: "/img/staya/terasa.webp", alt: "Покрита тераса с шезлонги и дъсчена настилка" },
};
