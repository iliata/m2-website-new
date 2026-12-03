/**
 * Временните снимки от одобрения макет, нарязани от scripts/slice-images.ts в public/img/.
 * Сменят се, когато дойдат истинските. Проверени са за надписи, лога и водни знаци (2026-12-03): чисти.
 */
export interface PlaceholderImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

const img = (src: string, alt: string, width: number, height: number): PlaceholderImage => ({ src, alt, width, height });

export const placeholderImages = {
  hero: img("/img/hero.webp", "Светъл дървен под със слънчеви сенки, кресло и малка масичка", 2200, 1200),
  dollhouse: img("/img/dollhouse.webp", "Къща в разрез с червен покрив: спалня, баня, кабинет, хол, кухня, коридор и тераса", 2000, 1240),
  /** 9 пакшота на дъски — временни, докато дойдат истинските продукти */
  planks: Array.from({ length: 9 }, (_, i) => img(`/img/planks/plank-${i + 1}.webp`, `Дъски, мостра ${i + 1}`, 800, 800)),
  /** Кръгчетата за цвят: 200×200 от средата на всяка дъска */
  swatches: Array.from({ length: 9 }, (_, i) => img(`/img/planks/swatch-${i + 1}.webp`, `Цвят, мостра ${i + 1}`, 200, 200)),
  /** Една стая с 5 различни пода (визуализаторът на началната страница) */
  roomFloors: [
    img("/img/room-floors/room-1.webp", "Хол със син диван и светъл натурален под", 1400, 933),
    img("/img/room-floors/room-2.webp", "Хол със син диван и много светъл, почти бял под", 1400, 933),
    img("/img/room-floors/room-3.webp", "Хол със син диван и меден под", 1400, 933),
    img("/img/room-floors/room-4.webp", "Хол със син диван и сиво-избелен под", 1400, 933),
    img("/img/room-floors/room-5.webp", "Хол със син диван и тъмен орехов под", 1400, 933),
  ],
} as const;
