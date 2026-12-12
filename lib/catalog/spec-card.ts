import { durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo } from "@/content/characteristics";
import { humanMeasure } from "./presentation";
import type { CategoryTree } from "./routes";
import type { Fact, Series, Variant } from "./types";

type SpecReader = (series: Series, variant: Variant) => string | undefined;
type SpecField = {
  key: string;
  label: string;
  format: string;
  source: string;
  read?: SpecReader;
  help?: string;
};

const unknownSource = "Not in the current data";
const field = (key: string, label: string, format: string, source = unknownSource, read?: SpecReader, help?: string): SpecField =>
  ({ key, label, format, source, read, help });

const numberBg = (value: number) => value.toLocaleString("bg-BG", { useGrouping: false, maximumFractionDigits: 4 });
const positive = (value: number | undefined): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;
const confirmed = <T>(fact?: Fact<T>) => fact?.confident ? fact.value : undefined;
const displayText = (value?: string | null) => {
  const clean = value?.trim();
  return clean && /[\p{L}\p{N}]/u.test(clean) && !/^(?:n\/?a|n\.d\.|няма данни|не е посочено|неизвестно|при запитване|уточнява се(?: при запитване)?|null|undefined|todo|lorem|test)$/iu.test(clean) ? clean : undefined;
};
const attr = (name: string) => (series: Series) => displayText(series.attributes[name]);

function boardSize(variant: Variant, scale = 1): string | undefined {
  const { widthMm, lengthMm, lengthRangeMm } = variant.format;
  const [min, max] = lengthRangeMm ?? [];
  const length = positive(min) && positive(max) && min <= max ? `${numberBg(min / scale)}–${numberBg(max / scale)}`
    : positive(lengthMm) ? numberBg(lengthMm / scale) : undefined;
  return positive(widthMm) && length ? `${numberBg(widthMm / scale)} × ${length} ${scale === 10 ? "см" : "мм"}` : undefined;
}

const measuredText = (raw?: string) => {
  const value = displayText(raw);
  return value && /\d\s*(?:mm|cm|мм|см)(?!\p{L})/iu.test(value) ? humanMeasure(value).replace(/(?<=\d)\s*[xх×]\s*(?=\d)/giu, " × ") : undefined;
};

const brand = field("brand", "Марка", "Text", "series.brand", (s) => displayText(s.brand));
const collection = field("collection", "Колекция", "Text", "series.collection", (s) => displayText(s.collection));
const material = field("material", "Материал", "Text", "Confident series.characteristics.material or attributes.Материал", (s) => {
  const value = confirmed(s.characteristics.material);
  return value ? materialLabels[value] : attr("Материал")(s);
});
const finish = field("finish", "Повърхност", "Text", "attributes.Повърхност or an explicit finish word in the variant’s product name", (s, v) => {
  const raw = attr("Повърхност")(s);
  if (raw) return raw;
  const words = v.name.match(/(?<![\p{L}\p{N}])(?:матов[аио]?|мат|matt?|glossy|high gloss|гланц(?:ов[аио]?)?|satin|сатен)(?![\p{L}\p{N}.-])/giu);
  const finishes = new Set(words?.map((word) => /мат|matt?/iu.test(word) ? "Матова" : /satin|сатен/iu.test(word) ? "Сатенена" : "Гланцова"));
  return finishes.size === 1 ? [...finishes][0] : undefined;
}, "Показва как повърхността отразява светлината, например матово, сатенено или гланцово.");
const size = field("size", "Ширина × дължина", "мм · pair or range", "variant.format.widthMm with lengthMm or lengthRangeMm", (_, v) => boardSize(v));
const thickness = field("thickness", "Обща дебелина", "мм · numbered options", "variant.format.thicknessMm, then attributes.Обща дебелина / Дебелина with units", (s, v) => {
  const values = v.format.thicknessMm?.filter(positive);
  return values?.length ? `${values.map(numberBg).join(" / ")} мм` : measuredText(s.attributes["Обща дебелина"] ?? s.attributes["Дебелина"]);
}, "Дебелината на цялото изделие, включително вградена подложка, когато тя е отчетена в данните.");
const wear = field("wearLayer", "Износващ слой", "мм / µm · number", "attributes.Дебелина на износоустойчивия слой (raw source has it; current page projection does not)", (s) => {
  const raw = s.attributes["Дебелина на износоустойчивия слой"]?.trim();
  return /^\d+(?:[.,]\d+)?\s*(?:µm|μm|мкм)$/iu.test(raw ?? "")
    ? raw?.replace(/\s*(?:µm|μm|мкм)$/iu, " µm").replace(".", ",") : measuredText(raw);
},
  "Тънкият защитен слой, който поема триенето при ходене. Измерва се отделно от общата дебелина.");
const heat = field("heating", "Подово отопление", "Да / Не", "Confident series.characteristics.underfloorHeating", (s) => {
  const value = confirmed(s.characteristics.underfloorHeating);
  return value === undefined ? undefined : value ? yesNo.yes : yesNo.no;
});
const moisture = field("moisture", "Подходящо при влага", "Text", "Confident series.characteristics.moisture", (s) => {
  const value = confirmed(s.characteristics.moisture);
  return value ? moistureLabels[value] : undefined;
});
const durability = field("durability", "Издръжливост", "Label and documented class", "Confident series.characteristics.durability", (s) => {
  const value = confirmed(s.characteristics.durability);
  const note = s.characteristics.durability?.note;
  return value ? `${durabilityLabels[value]}${note ? ` (${note})` : ""}` : undefined;
}, "Класът на употреба показва за какво натоварване е предназначен подът, а AC се отнася до устойчивостта на повърхността на изтриване.");
const color = field("color", "Цвят или декор", "Text", "variant.colorName, then confident variant.tone", (_, v) => {
  const tone = confirmed(v.tone);
  return displayText(v.colorName) ?? (tone ? toneLabels[tone] : undefined);
});
const rooms = field("rooms", "Подходящи помещения", "List", "Confident series.characteristics.rooms", (s) => confirmed(s.characteristics.rooms)?.map((room) => roomLabels[room]).join(", "));
const shape = field("plankKind", "Форма на елемента", "Text", "Confident variant.plankKind or series.characteristics.plankKind", (s, v) => {
  const value = confirmed(v.plankKind) ?? confirmed(s.characteristics.plankKind);
  return value ? plankKindLabels[value] : undefined;
});
const bevel = field("bevel", "Фаска", "Text", "attributes.Фаска (raw source has it; current page projection does not)", attr("Фаска"),
  "Леко скосен ръб, който очертава фугите между отделните дъски.");
const pack = field("packArea", "Площ в опаковка", "м² · number");
const pile = field("pile", "Височина на влакната", "мм / см · stated value", "attributes.Височина на нишките (raw source has it; current page projection does not)",
  (s) => measuredText(s.attributes["Височина на нишките"]));
const installation = field("installation", "Начин на монтаж", "Text", "attributes.Монтаж", attr("Монтаж"));
const included = field("included", "Включени части", "List", unknownSource, undefined, "Списък на частите, които се доставят заедно с продукта.");
const leafType = field("leafType", "Вид на крилото", "Text", "attributes.Вид на крилото", attr("Вид на крилото"),
  "Крилото е подвижната част на вратата, която отваряте и затваряте.");
const bathSize = field("size", "Габарити или посочен размер", "мм / см · stated dimensions", "attributes.Размер with an explicit length unit", (s) => measuredText(s.attributes["Размер"]),
  "Сравнете посочените размери с мястото за монтаж и уточнете коя страна е измерена, ако не е означена.");
const bathFinish = field("finish", "Цвят и покритие", "Text", "attributes.Покритие", attr("Покритие"));
const bathType = field("itemType", "Вид изделие", "Text", "attributes.Тип", attr("Тип"));
const bathShape = field("shape", "Форма", "Text", "attributes.Форма", attr("Форма"));
const features = field("features", "Функции", "Text", "attributes.Функции", attr("Функции"));
const doorOpening = field("opening", "Отвор в стената", "мм · width × height", unknownSource, undefined,
  "Това е строителният отвор, в който се монтира касата.");
const frame = field("frame", "Вид каса", "Text", unknownSource, undefined, "Касата е рамката, която закрепва вратата към стената.");
const wall = field("wallThickness", "Дебелина на стената", "мм · number or range");

type SpecSchema = { name: string; heading: string; key: SpecField[]; secondary: SpecField[]; doorGuide?: boolean };
const schema = (name: string, heading: string, key: SpecField[], secondary: SpecField[], doorGuide = false): SpecSchema =>
  ({ name, heading, key, secondary: [...secondary, brand, collection], doorGuide });
const floorHeading = "Размер и употреба";
const detailHeading = "Профил, размер и приложение";
const bathHeading = "Размери и монтаж";

export const specSchemas = {
  vinyl: schema("LVT и SPC", floorHeading, [size, thickness, wear, finish, heat], [material, moisture, durability, shape, color, rooms, bevel, pack]),
  laminate: schema("Ламинат", floorHeading, [size, thickness, finish, durability, heat], [material, moisture, shape, color, rooms, bevel, pack]),
  parquet: schema("Паркет и хибриден паркет", floorHeading, [size, thickness, field("topLayer", "Горен слой от дърво", "мм · number", unknownSource, undefined,
    "Дебелината само на горния слой дърво при многослойния паркет."), finish, heat], [material, durability, moisture, shape, rooms, color, bevel, pack]),
  resilient: schema("PVC настилки и линолеум", floorHeading, [size, thickness, wear, finish, installation], [material, durability, moisture, heat, color, rooms]),
  carpet: schema("Мокет", floorHeading, [size, thickness, pile, durability], [material, installation, color, rooms]),
  sport: schema("Спортни настилки", floorHeading, [size, thickness, field("sportUse", "Подходящи спортове", "List"), installation], [material, durability, color]),
  decking: schema("Декинг", floorHeading, [size, thickness, material, installation], [finish, shape, color]),
  turf: schema("Изкуствена трева", floorHeading, [size, pile, installation], [thickness, material, color]),
  panels: schema("Стенни панели и облицовки", "Размер, релеф и монтаж", [size, thickness, material, installation], [finish, color, pack]),
  tiles: schema("Плочки", "Формат, повърхност и полагане", [
    field("size", "Размер на плочката", "см · pair", "variant.format, then attributes.Размер на плочите (catalog convention: cm)", (s, v) => {
      const raw = /^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/u.exec(s.attributes["Размер на плочите"]?.trim() ?? "");
      const dimensions = raw?.slice(1).map((part) => Number(part.replace(",", ".")));
      const explicit = /^(\d+(?:[.,]\d+)?)\s*(мм|mm|см|cm)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(мм|mm|см|cm)$/iu.exec(s.attributes["Размер на плочите"]?.trim() ?? "");
      const cm = explicit && [1, 3].map((i) => Number(explicit[i].replace(",", ".")) / (/^(мм|mm)$/iu.test(explicit[i + 1]) ? 10 : 1));
      const sides = cm || dimensions;
      return boardSize(v, 10) ?? (sides?.every(positive) ? `${sides.map(numberBg).join(" × ")} см` : undefined);
    }), thickness, finish, field("slip", "Устойчивост на хлъзгане", "Class", "attributes.Клас против хлъзгане (raw source has it; current page projection does not)", attr("Клас против хлъзгане"),
      "Класът показва какво сцепление осигурява повърхността при конкретно изпитване."),
  ], [bathType, material, field("rectified", "Ректифицирани ръбове", "Да / Не", unknownSource, undefined,
    "Ръбовете са машинно изравнени, за да се постигнат по-точни размери и равномерни фуги."), pack]),
  doors: schema("Интериорни врати", "Крило, каса и монтаж", [
    field("leafHeight", "Предлагана височина на крилото", "мм / см · stated values", "attributes.Предлага се на височина", (s) => measuredText(s.attributes["Предлага се на височина"])),
    field("leafWidth", "Ширина на крилото", "мм · number"), doorOpening, frame,
    field("handing", "Посока на отваряне", "Text", unknownSource, undefined, "Ляво и дясно се определят по пантите от страната, към която се отваря крилото."),
    field("hardware", "Включен обков", "List", unknownSource, undefined, "Обков са дръжките, бравата и пантите. Уточнете кои са включени."),
  ], [leafType, wall], true),
  frames: schema("Каси за врати", "Размери и съвместимост", [frame, wall, doorOpening, included], [material, color], true),
  handles: schema("Дръжки за врати", "Размери и съвместимост", [bathSize, field("compatibility", "Съвместима брава или крило", "Text"), included], [material, finish, color]),
  fixtures: schema("Санитария и мебели за баня", bathHeading, [bathSize, installation, included], [bathType, bathFinish, material, bathShape, features,
    field("drain", "Оттичане", "Text", "attributes.Оттичане", attr("Оттичане"))]),
  fittings: schema("Смесители и душове", bathHeading, [bathSize, installation, included], [bathType, bathFinish, material, features,
    field("controls", "Управление", "Text", "attributes.Ръкохватки", attr("Ръкохватки"))]),
  bathParts: schema("Части и аксесоари за баня", bathHeading, [bathSize, installation, field("compatibility", "Съвместими изделия", "List"), included], [bathType, bathFinish, material, bathShape, features]),
  trim: schema("Первази и лайсни", detailHeading, [size, thickness, material, installation], [finish, color]),
  underlay: schema("Подложки", detailHeading, [thickness, field("compatibility", "Подходящи настилки", "List"), heat], [size, material, pack]),
  tools: schema("Инструменти и монтажни аксесоари", detailHeading, [field("application", "Приложение", "Text", "attributes.Приложение", attr("Приложение")), bathSize, included], [material]),
  other: schema("Други изделия", detailHeading, [bathSize, material], [installation, included]),
} satisfies Record<string, SpecSchema>;

export type SpecGroup = keyof typeof specSchemas;
const rootGroups: Record<string, SpecGroup> = {
  "cat-38": "laminate", "cat-47": "parquet", "cat-401": "parquet", "cat-49": "vinyl",
  "cat-267": "resilient", "cat-436": "resilient", "cat-51": "carpet", "cat-328": "carpet", "cat-282": "sport",
  "cat-333": "underlay", "cat-334": "trim", "cat-402": "trim", "cat-62": "panels", "cat-65": "decking", "cat-329": "turf",
  "cat-70": "doors", "cat-285": "frames", "cat-352": "handles", "cat-106": "tiles", "cat-280": "fixtures", "cat-271": "tools",
};
/** подкатегориите на „Санитарен фаянс“ (категориите на стария сайт, решение № 88); останалите са „fixtures“ */
const bathSubgroups: Record<string, SpecGroup> = {
  "cat-346": "fittings", "cat-340": "fittings", "cat-349": "bathParts", "cat-345": "bathParts",
  "cat-350": "bathParts", "cat-336": "bathParts", "cat-344": "bathParts", "cat-341": "bathParts",
};

export function specGroupOf(series: Series, tree: CategoryTree): SpecGroup {
  // аксесоарите към облицовките (ъгли, профили, лепила) са в „Панели“ на стария сайт, но описанието им е като на профил
  if (series.unlisted === "accessory") return "trim";
  const root = tree.root(series.categoryId)?.id;
  if (root && bathSubgroups[root]) return bathSubgroups[root];
  if (root === "cat-280") {
    let node = tree.get(series.categoryId);
    while (node && node.id !== root) {
      const group = bathSubgroups[node.id];
      if (group) return group;
      node = node.parentId ? tree.get(node.parentId) : undefined;
    }
  }
  return rootGroups[root ?? ""] ?? "other";
}

export const specUnknown = "Уточнява се при запитване";
export function specRows(group: SpecGroup, series: Series, variant: Variant) {
  const schema = specSchemas[group];
  return [
    ...schema.key.map((field) => ({ ...field, importance: "key" as const })),
    ...schema.secondary.map((field) => ({ ...field, importance: "secondary" as const })),
  ].map(({ key, label, importance, source, format, help, read }) => ({
    key, label, importance, source, format, help, value: displayText(read?.(series, variant)),
  }));
}
