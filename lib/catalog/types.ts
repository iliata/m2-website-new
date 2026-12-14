/**
 * Типове на данните, изтеглени от стария сайт (scripts/scrape.ts → data/*.json).
 *
 * Това е СУРОВИЯТ запис „един продукт = една страница на m2-bg.com“.
 * Моделът на сайта Серия → Варианти, характеристиките и договорът CatalogSource
 * се правят във Фаза 2 (виж docs/DATA.md и INTEGRATIONS.md). Компонентите не четат
 * data/*.json директно.
 */

import type { SectionId } from "@/config/sections";
import type { ImageRole } from "./image-role";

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
  /** Подкатегориите ѝ имат свои страници: /<раздел>/<категория>/<подкатегория> (решение 64) */
  childPages?: boolean;
}

export interface Price {
  amount: number;
  currency: "EUR" | "BGN";
  /** Например „м²“, „бр.“, „пакет“ */
  unit?: string;
  /**
   * Цената е най-ниската за продукт, който се сглобява по избор (врата от конфигуратора: крило + стандартна каса).
   * Показва се „от 576,00 € с ДДС“. Само от данните, никога по предположение.
   */
  from?: boolean;
}

export type Availability = "in_stock" | "on_order" | "out_of_stock" | "unknown";
export type CatalogVisibility = "public" | "hidden" | "archived";

export interface Product {
  id: string;
  slug: string;
  /** Код / артикулен номер */
  code: string;
  legacyItemId?: number | null;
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
  /** Втора цена от стария сайт, напр. „90.67 € бр.“ (за пакет или брой). Показва се както е. */
  secondaryPrice?: Price | null;
  /** В „Промоции“ / „Разпродажба“ или с „ПРОМО“ в името */
  isPromo?: boolean;
  /** Всички категории, в които продуктът е изброен на стария сайт */
  listedIn?: string[];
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

/* ───────────────────────── Модел на сайта: Серия → Варианти (Фаза 2) ───────────────────────── */

/** Издръжливост (решение 2, Фаза 2). Класът стои в `Fact.note` като пояснение. */
export type Durability = "bedroom" | "home" | "family" | "commercial";
/** Влага (решение 3): не е за влажни помещения / кухня и коридор / баня */
export type Moisture = "none" | "kitchen" | "bathroom";
/** Тон на цвета (решение 4): определя се по снимката */
export type Tone = "white" | "light" | "natural" | "grey" | "dark";
/** Вид: тясна дъска / широка дъска / рибена кост / плочка */
export type PlankKind = "narrow" | "wide" | "herringbone" | "tile";
/** Вид материал (от категорията на стария сайт) */
export type Material =
  | "laminate"
  | "parquet"
  | "hybrid"
  | "vinyl"
  | "pvc"
  | "linoleum"
  | "carpet"
  | "sport"
  | "decking"
  | "turf"
  | "wall-panel"
  | "wall-3d"
  | "wall-pvc"
  | "underlay"
  | "skirting"
  | "profile"
  | "ceramic"
  | "door"
  | "bath"
  | "tool";
/** Помещения — същите id като content/rooms.ts */
export type RoomKey = "spalnya" | "banya" | "kabinet" | "hol" | "kuhnya" | "koridor" | "terasa";

/** Откъде е стойността */
export type FactSource = "table" | "name" | "category" | "text" | "photo" | "derived" | "review";

/**
 * Една характеристика с произхода си. `confident: false` → НЕ се показва на сайта, а е в списъка за преглед
 * (решение 10). `note` е техническият термин за пояснение („клас 32“).
 */
export interface Fact<T> {
  value: T;
  source: FactSource;
  confident: boolean;
  note?: string;
}

export interface Characteristics {
  material?: Fact<Material>;
  plankKind?: Fact<PlankKind>;
  rooms?: Fact<RoomKey[]>;
  durability?: Fact<Durability>;
  moisture?: Fact<Moisture>;
  underfloorHeating?: Fact<boolean>;
  /** Дебелина в мм (може да е няколко: „4mm, 6mm“) */
  thicknessMm?: Fact<number[]>;
}

/** Размер на дъската/плочата в мм, както е в данните */
export interface Format {
  lengthMm?: number;
  /** Някои дъски идват в няколко дължини (450–1800) */
  lengthRangeMm?: [number, number];
  widthMm?: number;
  thicknessMm?: number[];
}

/** Полета за визуализатора (Фаза 4). Засега празни (null). */
export interface VisualizerSlots {
  /** Безшевна текстура */
  textureUrl: string | null;
  /** Реален размер на текстурата в мм (ширина × височина) */
  textureSizeMm: [number, number] | null;
  /** Начин на редене */
  layingPattern: "straight" | "herringbone" | "chevron" | "tile" | null;
  /** Гланц 0 (мат) … 1 (гланц) */
  gloss: number | null;
  /** За врати: снимка отпред без фон */
  cutoutUrl: string | null;
}

export interface Variant {
  /** = id на продукта (item-187) */
  id: string;
  slug: string;
  code: string;
  /** Известен MPanel elem ID; при старите данни може да се вземе от sourceUrl. */
  legacyItemId?: number | null;
  /** Състояние от източника, когато той пази скрити и архивирани записи. */
  visibility?: CatalogVisibility;
  /** Пълното име от стария сайт */
  name: string;
  /** Името на цвета/декора за кръгчето („Rovere Conero“); null ако серията има един вариант без цвят */
  colorName: string | null;
  format: Format;
  /** Кратък етикет на размера за бутона („270 × 2200 мм, 11 мм“) */
  formatLabel: string | null;
  images: string[];
  /**
   * Роля на всяка снимка, по реда на `images`: „product“ (мостра, изделие на чист фон), „scene“ (в стая, на двор)
   * или „unknown“. Източникът може да я подаде направо (Gensoft); за снимките от стария сайт се смята при
   * сглобяването (scripts/image-roles.ts). Липсва или е по-къса → „unknown“. Чете се през lib/catalog/images.ts.
   */
  imageRoles?: ImageRole[];
  /** Избраната в панела главна снимка (поле на сайта, lib/catalog/site-fields.ts): води пред правилото за ролите */
  primaryImage?: string;
  /** Написан в панела alt текст по адрес на снимката; без него сайтът слага автоматичен */
  imageAlts?: Record<string, string>;
  /** Спрян за пробване във визуализатора от панела или от ограничение на марката */
  tryStopped?: boolean;
  /** null → „Цена при запитване“ */
  price: Price | null;
  oldPrice: Price | null;
  secondaryPrice: Price | null;
  isPromo: boolean;
  availability: Availability;
  tone?: Fact<Tone>;
  /** Вид на този вариант (в една серия може да има и дъски, и рибена кост) */
  plankKind?: Fact<PlankKind>;
  visualizer: VisualizerSlots;
  sourceUrl?: string;
  /** Първото изречение от описанието на този вариант, ако е различно от това на серията (преглед Д3) */
  lead?: string;
}

export interface Series {
  id: string;
  slug: string;
  /** Име за хората: „Skema Lumbertech Varnish“ */
  name: string;
  brand: string | null;
  collection: string | null;
  /** ръчно зададена колекция от панела: „Марка|Име“ или „-“ за „без колекция“ (lib/catalog/collections.ts) */
  collectionRef?: string;
  sectionId: SectionId;
  categoryId: string;
  visibility?: CatalogVisibility;
  /**
   * Има адрес и се намира в търсенето, но не е в списъците на категориите (решение № 88): „clearance“ —
   * разпродажбата на стария сайт, само в /kategorii/razprodazhba; „accessory“ — аксесоар към облицовка, само в
   * блока „Аксесоари към облицовката“ на панела.
   */
  unlisted?: "clearance" | "accessory";
  /**
   * Вид на продукта за човек, в единствено число („Декинг“, „Интериорна врата“). Източникът може да го подаде
   * направо; иначе се извежда от категорията (lib/catalog/product-type.ts). Показва се през productTypeOf().
   */
  productType?: string;
  /** Описание от стария сайт (HTML), взето от първия вариант */
  description: string;
  characteristics: Characteristics;
  /** Оригиналната таблица на стария сайт (за Врати, Баня, За професионалисти — решение 5) */
  attributes: Record<string, string>;
  variants: Variant[];
  /** Всички видове във вариантите (за филтрите); при смесена серия characteristics.plankKind липсва */
  plankKinds?: PlankKind[];
  /** Най-ниската цена от вариантите в основната мярка; null ако всички са при запитване */
  priceFrom: Price | null;
  /** Групирането е сигурно; false → в списъка за преглед */
  groupingConfident: boolean;
  /** Стаите, за които видът на продукта е подходящ (lib/catalog/rooms.ts); след отбелязаните стаи */
  roomsByType?: RoomKey[];
  /** Видовете обекти („По вид обект“), сметнати по data/segment-rules.json (lib/catalog/segments.ts) */
  segments?: string[];
  /** Защо групирането е под въпрос (за списъка за преглед) */
  groupingNote?: string;
  /** Бележка под снимките: чертежът на врата от набора на конфигуратора не е снимка на продукта (решение № 125) */
  imageNote?: string;
  /** Как се казва изборът между вариантите, когато не е цвят или покритие: „Модел“ (вратите от конфигуратора) */
  variantLabel?: string;
  /** Заглавие и описание за Google, написани в панела (поле на сайта); празно → автоматичните */
  seo?: { title?: string; description?: string };
}

export interface SeriesFilter {
  sectionId?: SectionId;
  categoryId?: string;
  /** Включва подкатегориите */
  withSubcategories?: boolean;
  /** Само сериите с поне един вариант в промоция (страниците „Промоции“ и „Разпродажба“) */
  promo?: boolean;
}

/**
 * Един ред за търсенето (lib/catalog/search.ts): готовите за сравнение полета на серията, без самата серия.
 * Страницата с резултати зарежда само показаните серии по `slug`.
 */
export interface SearchDoc {
  slug: string;
  sectionId: SectionId | null;
  /** за подреждането при равен резултат */
  name: string;
  /** полетата, вече с малки букви и без ударения: име, марка, колекция, кодове, варианти, категории, всекидневни думи */
  fields: [name: string, brand: string, collection: string, code: string, variant: string, category: string, everyday: string];
  /** вариантите: код, име и id (за точното търсене по код) */
  variants: [code: string, name: string, id: string][];
  /** „Препоръчани“ (lib/catalog/query.ts, recommendedRank) */
  rank: number[];
  /** мястото на серията в каталога: редът при напълно равни резултати */
  order: number;
}

/**
 * Единственият начин компонентите да четат продукти (CLAUDE.md, правило 9).
 * Сега: JSON (lib/catalog/json-source.ts). По-късно: Gensoft (INTEGRATIONS.md).
 */
export interface CatalogSource {
  categories(): Promise<Category[]>;
  listSeries(filter?: SeriesFilter): Promise<Series[]>;
  getSeries(slug: string): Promise<Series | null>;
  getVariant(id: string): Promise<{ series: Series; variant: Variant } | null>;
  /** Вариантът с точно този код (текст, с водещите нули) */
  findByCode(code: string): Promise<{ series: Series; variant: Variant } | null>;
  /** id на категориите от първо ниво в раздела, в които има серии */
  sectionRoots(sectionId: SectionId): Promise<string[]>;
  /** Редовете за търсенето: целият каталог или един раздел */
  searchDocs(sectionId?: SectionId): Promise<SearchDoc[]>;
}
