/**
 * Типове на данните, изтеглени от стария сайт (scripts/scrape.ts → data/*.json).
 *
 * Това е СУРОВИЯТ запис „един продукт = една страница на m2-bg.com“.
 * Моделът на сайта Серия → Варианти, характеристиките и договорът CatalogSource
 * се правят във Фаза 2 (виж docs/DATA.md и INTEGRATIONS.md). Компонентите не четат
 * data/*.json директно.
 */

import type { SectionId } from "@/config/sections";

export interface Category {
  id: string;
  slug: string;
  name: string;
  /** null за категория от първо ниво */
  parentId: string | null;
  /** Към кой раздел принадлежи */
  sectionId: SectionId | null;
  description?: string;
  image?: string;
  /** Адрес на стария сайт — за 301 пренасочвания */
  sourceUrl?: string;
  order?: number;
  /** Демонстрационна категория (data/categories.demo.json) */
  isDemo?: boolean;
}

export interface Price {
  amount: number;
  currency: "EUR" | "BGN";
  /** Например „м²“, „бр.“, „пакет“ */
  unit?: string;
}

export type Availability = "in_stock" | "on_order" | "out_of_stock" | "unknown";

export interface Product {
  id: string;
  slug: string;
  /** Код / артикулен номер */
  code: string;
  name: string;
  brand?: string;
  categoryId: string;
  sectionId: SectionId | null;
  images: string[];
  /** Чист текст или ограничен HTML от източника */
  description: string;
  /** null означава „Цена при запитване“ */
  price: Price | null;
  /** Стара цена при намаление */
  oldPrice?: Price | null;
  isNew?: boolean;
  availability: Availability;
  /** Технически характеристики, както са на стария сайт: „Клас“ → „AC5“ … */
  attributes: Record<string, string>;
  relatedIds?: string[];
  sourceUrl?: string;
  updatedAt?: string;
  /** Демонстрационен запис (data/products.demo.json), не е реален артикул. */
  isDemo?: boolean;
}
