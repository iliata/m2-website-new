/**
 * Текстовете на вратите и дръжките Barański в каталога, генерирани от набора на конфигуратора
 * (lib/doors/catalog-products.ts, решение № 125). Нищо тук не е твърдение за продукта: имената и стойностите идват
 * от данните, а изреченията само ги подреждат.
 */
export const doorCatalogText = {
  /** марката в каталога, както е на стария сайт: по нея работят филтърът и съпоставянето */
  brand: (line: string) => `Baranski ${line}`,
  doorSeries: (collection: string) => `Врата ${collection}`,
  doorVariant: (model: string) => `Врата ${model}`,
  doorType: "Интериорна врата",
  handleSeries: (model: string) => `Дръжка ${model}`,
  handleType: "Дръжка за врата",
  /** кратък неутрален текст от данните */
  doorDescription: (line: string, collection: string, models: string[]) =>
    `Интериорни врати Barański ${line}, колекция ${collection}. ${models.length === 1 ? "Един модел" : `${models.length} модела`}: ${models.join(", ")}.`,
  handleDescription: (line: string, model: string, colours: string[]) =>
    `Дръжка за интериорна врата Barański ${line}, модел ${model}.${colours.length ? ` Цветове: ${colours.join(", ")}.` : ""}`,
  modelLead: (model: string, hint?: string) => (hint ? `Модел ${model}: ${hint}.` : `Модел ${model}.`),
  attribute: {
    maker: "Производител",
    line: "Линия",
    collection: "Колекция",
    models: "Модели",
    construction: "Начин на отваряне",
    width: "Ширина на крилото",
    rebate: "Фалц",
    glass: "Стъкло",
    handleColours: "Цветове",
    handleLock: "За заключване",
  },
  maker: "Barański",
  /** под снимката: чертежът не е снимка на продукта */
  /** заглавието над избора между вариантите на страницата */
  variantLabel: { model: "Модел", handle: "Цвят и заключване" },
  drawingNote: "Изображението е схематичен чертеж, не е снимка на вратата.",
  drawingAlt: (name: string) => `Схематичен чертеж: ${name}`,
  /** какво означава цената „от“ на врата */
  fromNote: "Цената е за еднокрила отваряема врата с ширина 80 см в основния вариант, със стандартна каса и без дръжка. Точната цена за Вашата врата се смята в конфигуратора.",
  from: "от",
};
