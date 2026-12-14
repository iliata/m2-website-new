/**
 * Договорът за данните на конфигуратора на врати (docs/DOOR-CONFIGURATOR.md, DECISIONS.md № 96–104).
 *
 * Всичко, което клиентът може да избере, идва от един файл с данни (`DoorDataset`): колекции, модели, опции,
 * правила за съвместимост и цени. Кодът знае само ИМЕНАТА на параметрите (`paramIds`), защото стъпките и
 * чертежите са за тях. Кои опции има всеки параметър, кое с кое върви и колко струва, се зарежда с данните,
 * без промяна в кода.
 *
 * Без React, без Next и без „server-only“: типовете се ползват от ядрото, тестовете и сървъра.
 */

export const DATASET_SCHEMA = "m2.door-configurator" as const;
/** Сменя се само при несъвместима промяна на формата; новите незадължителни полета не я местят */
export const DATASET_VERSION = 1 as const;

/**
 * Параметрите на една врата. Изведени са от поръчката към производителя (XML: `Parameter_*`) и от неговия
 * конфигуратор за търговци; съответствието е в docs/DOOR-CONFIGURATOR.md § 2.
 */
export const paramIds = [
  "leafCount", // еднокрила / двукрила (Parameter_DoorDual)
  "construction", // отваряема / плъзгаща по стената / плъзгаща в касета (Parameter_DoorOpen, DoorComposition)
  "model", // моделът на крилото; колекцията е `group` на модела (Parameter_Collection + Parameter_Product)
  "colourMode", // един или два цвята (Parameter_ColorMode)
  "colour", // цветът; при два цвята е външният (Parameter_Color)
  "colour2", // вътрешният цвят при два цвята (Parameter_Color2)
  "width", // ширина на крилото (Parameter_DoorWidth)
  "passiveModel", // двукрила врата: моделът на второто (пасивното) крило; от същата колекция
  "passiveWidth", // двукрила врата: ширината на второто крило
  "height", // стандартна / скъсена (Parameter_DoorNorm, DoorNormElongation)
  "side", // лява / дясна (Parameter_DoorDirection)
  "rebate", // с фалц / без фалц (Parameter_DoorType)
  "glass", // стъклото (Parameter_Glass, GlassDecoration, GlassSide)
  "lockFunction", // как да се заключва: без / ключ / патрон / баня. Въпросът към клиента
  "lock", // бравата: вид, заключване и цвят в едно (Parameter_DoorLock); следва от `lockFunction` и `rebate`
  "hinges", // пантите (Parameter_Hinge)
  "ventilation", // вентилация (Parameter_DoorVentilation)
  "edge", // кантът на крилото (Parameter_Rim)
  "application", // декоративните инкрустации (Parameter_Pattern1/2)
  "extras", // допълнителни опции, повече от една (Parameter_Option)
  "frameType", // видът на касата (Parameter_ProductCategory при касата)
  "wallRange", // обхватът на касата по дебелина на стената (Parameter_Thickness); следва от `wallMm`
  "frameColour", // цветът на касата; „като крилото“ по подразбиране
  "architrave", // первазите (Parameter_Band)
  "slidingSystem", // плъзгащата система или касетата (ProductCategory „Prowadnica“)
  "handleModel", // дръжката (Parameter_Product при дръжките)
  "handleColour", // цветът на дръжката (Parameter_Color при дръжките)
] as const;
export type ParamId = (typeof paramIds)[number];

/** Параметри с повече от една избрана опция */
export const multiParams: readonly ParamId[] = ["extras"];

/** В условията може да стои и колекцията: тя не се избира отделно, а следва от модела */
export type CondParam = ParamId | "collection";

export const lockFunctions = ["none", "key", "cylinder", "wc"] as const;
export type LockFunction = (typeof lockFunctions)[number];

/** Схематичен чертеж на модел: правоъгълници в мрежа 100 × 220 (ширина × височина на крилото) */
export interface DoorSketch {
  /** остъкляване */
  glass?: [x: number, y: number, w: number, h: number][];
  /** фрези, летви и инкрустации: линии */
  lines?: [x1: number, y1: number, x2: number, y2: number][];
  /** панели (рамки) */
  panels?: [x: number, y: number, w: number, h: number][];
}

export interface DoorOption {
  /** само малки латински букви, цифри и „-“: влиза в адреса за споделяне */
  id: string;
  /** както го вижда клиентът, на български */
  label: string;
  /** кратко обяснение под името */
  hint?: string;
  /** кодът на производителя за тази опция. Само за служителите; липсва, ако данните не го носят */
  code?: string;
  /** името при производителя, както е в неговите документи. Само за служителите */
  mfrLabel?: string;
  /** за модел: id на колекцията; за други параметри: свободна група за подреждане */
  group?: string;
  /** за брава: кой начин на заключване обслужва */
  fn?: LockFunction;
  /** за цвят: ориентировъчен цвят за схематичния изглед (#rrggbb) */
  swatch?: string;
  /** за модел: схематичен чертеж */
  sketch?: DoorSketch;
  /** за обхват на касата: дебелина на стената в мм, от–до включително */
  range?: { min: number; max: number };
  /** за ширина: отворът в стената в мм, който производителят иска за това крило */
  opening?: { w: number; h: number };
  /** „няма“ / „без“: не носи ред в цената и не се изброява в описанието */
  isNone?: boolean;
}

export interface DoorCollection {
  id: string;
  label: string;
  /** линията на производителя („Optimo“, „Premium“) */
  line?: string;
  /** кратко описание за клиента */
  hint?: string;
  /** серията в каталога на сайта (slug) и вариантът ѝ: за връзката от продуктовата страница и за запитването */
  catalogSeries?: string;
  catalogVariantId?: string;
}

/** Едно условие: стойността на параметъра е сред изброените. Условията в списък важат заедно (И). */
export interface Cond {
  param: CondParam;
  in: string[];
}

/**
 * Правило за съвместимост. Когато всички условия в `when` са изпълнени:
 * - `allow`: за `param` са възможни САМО тези опции;
 * - `deny`: тези опции НЕ са възможни.
 * `reason` се показва на клиента до изключената опция, затова е на човешки език.
 */
export interface Rule {
  id: string;
  when: Cond[];
  param: ParamId;
  allow?: string[];
  deny?: string[];
  reason: string;
}

/**
 * Къде правилата са ПЪЛНИ. Ако за параметър няма запис, който да покрива текущия избор, съвместимостта не е
 * потвърдена от производителя: опциите се предлагат с бележка „уточнява се при запитване“, не се крият и не се
 * отгатват.
 */
export interface Coverage {
  param: ParamId;
  when?: Cond[];
  /** само тези опции са потвърдени; липсва → всички опции на параметъра */
  options?: string[];
}

/** Кога параметърът изобщо има смисъл (напр. стъкло само при остъклен модел). Без запис → винаги. */
export interface Applies {
  param: ParamId;
  when: Cond[];
}

export const priceLineIds = ["leaf", "passive", "frame", "sliding", "handle"] as const;
export type PriceLineId = (typeof priceLineIds)[number];

/**
 * Ред от ценовата листа. `list` е листовата цена на производителя БЕЗ ДДС във валутата на данните.
 * - `base`: цената на компонента в състоянието от `when`. Параметрите, изброени в `when`, са включени в нея.
 * - `surcharge`: доплащане за опцията на `param`, посочена в `when`. 0 значи „включено в цената“.
 */
export interface PriceRow {
  id: string;
  line: PriceLineId;
  kind: "base" | "surcharge";
  /** само за доплащане: за кой параметър е */
  param?: ParamId;
  when: Cond[];
  list: number;
  /** пълният символ на производителя за точно това изпълнение, ако данните го носят. Само за служителите */
  code?: string;
}

export interface DoorPricing {
  currency: "EUR";
  /** дребната цена = листовата × коефициента, после ДДС. ВРЕМЕННО, докато собственикът потвърди формулата */
  coefficient: number;
  vatRate: number;
  provisional: boolean;
  /** кои параметри влияят на цената на всеки ред. За избрана опция без ред в листата цената е „при запитване“ */
  priced: Partial<Record<PriceLineId, ParamId[]>>;
}

export interface DoorDataset {
  schema: typeof DATASET_SCHEMA;
  version: typeof DATASET_VERSION;
  /** име на набора данни; влиза в запитването, за да се знае по кои данни е смятано */
  id: string;
  updatedAt: string;
  /** измислени цени за проба: сайтът го казва на видно място (CLAUDE.md, правило 3) */
  demo: boolean;
  manufacturer: string;
  collections: DoorCollection[];
  params: Record<ParamId, DoorOption[]>;
  /** стойности по подразбиране за параметрите, които клиентът не е длъжен да пипа */
  defaults: Partial<Record<ParamId, string>>;
  applies: Applies[];
  rules: Rule[];
  coverage: Coverage[];
  pricing: DoorPricing;
  prices: PriceRow[];
}

/** Изборът на клиента */
export interface DoorState {
  /** избраната опция за всеки параметър (без `extras` и `wallRange`) */
  values: Partial<Record<ParamId, string>>;
  extras: string[];
  /** дебелината на стената в мм, както я е измерил клиентът; null → не я знае */
  wallMm: number | null;
  /** брой еднакви врати */
  qty: number;
  /** параметрите, които клиентът е избрал сам. Само те НЕ се сменят автоматично. */
  touched: ParamId[];
}

export const MAX_QTY = 20;
export const WALL_MM = { min: 40, max: 760 } as const;
