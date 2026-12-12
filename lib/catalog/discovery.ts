import { durabilityLabels, moistureLabels } from "@/content/characteristics";
import { rooms, type RoomId } from "@/content/rooms";
import { priceOrAsk } from "./price";
import { toneOf, variantName } from "./query";
import { roomTier } from "./rooms";
import { appearance } from "./appearance";
import type { CategoryTree } from "./routes";
import type { Series, Variant, SeriesFilter } from "./types";

export const discoveryKinds = {
  floors: { label: "Под", note: "Дървесен вид, винил и други настилки", href: "/podove" },
  tiles: { label: "Плочки", note: "Варианти за облицовка на баня или кухня", href: "/banya/plochki-granitogres-i-fayans" },
  basins: { label: "Умивалник", note: "За плот, за стена или за мебел", href: "/banya/sanitaren-fayans/umivalnitsi" },
  showers: { label: "Душ система", note: "Комплекти за душ зоната", href: "/banya/sanitaren-fayans/dushove-i-dush-sistemi" },
  toilets: { label: "Тоалетна", note: "Модели за стена или под", href: "/banya/sanitaren-fayans/toaletni-chinii" },
  furniture: { label: "Шкаф за баня", note: "Шкафове и съхранение", href: "/banya/sanitaren-fayans/mebeli" },
  tubs: { label: "Вана", note: "Свободностоящи и за вграждане", href: "/banya/sanitaren-fayans/vani" },
  walls: { label: "Облицовка за стена", note: "Панели и декоративни повърхности", href: "/steni" },
  doors: { label: "Врата", note: "Модели за вътрешни помещения", href: "/vrati/interiorni-vrati" },
  outdoor: { label: "Настилка навън", note: "Декинг и изкуствена трева", href: "/navan" },
} as const;

export type DiscoveryKind = keyof typeof discoveryKinds;

export const looks = {
  "light-wood": { label: "Светло дърво", swatch: "#dcc8a4" },
  light: { label: "Светло", swatch: "#eadfcd" },
  natural: { label: "Топъл тон", swatch: "#a77a4e" },
  grey: { label: "Сиво", swatch: "#a4a8a3" },
  dark: { label: "Тъмно", swatch: "#604438" },
  stone: { label: "Каменен вид", swatch: "#9b9391" },
} as const;

export type Look = keyof typeof looks;
type Need = "heating" | "water" | "pets" | "kids";
type Params = Record<string, string | string[] | undefined>;
export const discoveryLimit = 8;

export interface DiscoveryChoice {
  room?: RoomId;
  kind?: DiscoveryKind;
  look?: Look;
  budget?: number;
  needs: Need[];
}

export function budgetsForKind(kind: DiscoveryKind) {
  return kind === "floors" || kind === "tiles" ? [35, 60, 100] : [];
}

export function kindsForRoom(room: RoomId): DiscoveryKind[] {
  switch (room) {
    case "banya": return ["tiles", "basins", "showers", "toilets", "furniture", "tubs"];
    case "terasa": return ["outdoor"];
    case "kuhnya": return ["floors", "tiles", "walls", "doors"];
    default: return ["floors", "walls", "doors"];
  }
}

export function looksForKind(kind: DiscoveryKind): Look[] {
  if (kind === "floors") return ["light-wood", "light", "natural", "grey", "dark"];
  if (kind === "tiles") return ["light", "grey", "dark", "stone"];
  return [];
}

const value = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;

export function parseDiscovery(params: Params): DiscoveryChoice {
  const room = rooms.find((item) => item.id === value(params.pomeshtenie))?.id;
  const legacy = value(params.ton);
  const legacyLook = legacy === "white" ? "light" : legacy;
  const requestedKind = value(params.vid) ?? (legacy || value(params.nuzhdi) ? (room === "terasa" ? "outdoor" : "floors") : undefined);
  const kind = room ? kindsForRoom(room).find((item) => item === requestedKind) : undefined;
  const look = kind ? looksForKind(kind).find((item) => item === (value(params.vizhiya) ?? legacyLook)) : undefined;
  const needs = (["heating", "water", "pets", "kids"] as const).filter((need) => value(params.nuzhdi)?.split(",").includes(need));
  const budget = kind ? budgetsForKind(kind).find((amount) => String(amount) === value(params.byudzhet)) : undefined;
  return { room, kind, look, budget, needs: kind === "floors" ? needs : [] };
}

export function discoveryHref(choice: Partial<DiscoveryChoice>) {
  const params = new URLSearchParams();
  if (choice.room) params.set("pomeshtenie", choice.room);
  if (choice.kind) params.set("vid", choice.kind);
  if (choice.look) params.set("vizhiya", choice.look);
  if (choice.budget) params.set("byudzhet", String(choice.budget));
  if (choice.needs?.length) params.set("nuzhdi", choice.needs.join(","));
  return params.size ? `/pomoshtnik?${params}` : "/pomoshtnik";
}

const spokenRooms: Partial<Record<RoomId, RegExp>> = {
  hol: /^(?:хол|хола|дневн(?:а|ата))$/u,
  banya: /^баня(?:та)?$/u,
  kuhnya: /^кухня(?:та)?$/u,
  spalnya: /^спалня(?:та)?$/u,
  koridor: /^коридор(?:а)?$/u,
  terasa: /^тераса(?:та)?$/u,
  kabinet: /^кабинет(?:а)?$/u,
};
const spokenKinds: Partial<Record<DiscoveryKind, RegExp>> = {
  floors: /^(?:под|подове|настилка|настилки)$/u,
  tiles: /^плоч(?:ки|ка)$/u,
  basins: /^(?:мивка|мивки|умивалник|умивалници)$/u,
  showers: /^душ(?:а|ове)?$/u,
  toilets: /^тоалетн(?:а|и)$/u,
  tubs: /^ван(?:а|и)$/u,
  doors: /^врат(?:а|и)$/u,
  outdoor: /^(?:декинг|настилка)$/u,
};
const filler = /^(?:за|с|със|в|във|вид|търся|искам|покажете|ми|система|чиния|на|подходящ[аи]?)$/u;
const woodWords = /^дърв(?:ес[е]?н[аио]?|ен[аио]?|о)$/u;
const lightWords = /^(?:свет[ъллаои]+|бял[аио]?)$/u;
const darkWords = /^тъм(?:ен|на|ни|но)$/u;
const greyWords = /^сив[аио]?$/u;

export function spokenDiscovery(input: string): Partial<DiscoveryChoice> | undefined {
  const words = input.toLowerCase().trim().split(/[\s,!?]+/u).filter(Boolean);
  const room = rooms.find(({ id }) => words.some((word) => spokenRooms[id]?.test(word)))?.id;
  if (!room) return;
  const kind = kindsForRoom(room).find((kind) => words.some((word) => spokenKinds[kind]?.test(word)));
  if (!kind || words.some((word) =>
    ![spokenRooms[room], spokenKinds[kind], filler, woodWords, lightWords, darkWords, greyWords].some((pattern) => pattern?.test(word)))) return;
  const wood = words.some((word) => woodWords.test(word));
  const light = words.some((word) => lightWords.test(word));
  const dark = words.some((word) => darkWords.test(word));
  const grey = words.some((word) => greyWords.test(word));
  if (Number(light) + Number(dark) + Number(grey) > 1 || (wood && (!light || kind !== "floors"))) return;
  const look = light ? (wood ? "light-wood" : "light") : dark ? "dark" : grey ? "grey" : undefined;
  if (look && !looksForKind(kind).includes(look)) return;
  return { room, kind, look };
}

const floorAccessories = new Set(["cat-333", "cat-334", "cat-402"]);
const bathKinds: Record<string, DiscoveryKind> = {
  "cat-106": "tiles", "cat-348": "basins", "cat-340": "showers", "cat-347": "toilets",
  "cat-342": "furniture", "cat-338": "tubs",
};

/**
 * Кои серии да се заредят за един вид: всяка серия от този вид е сред тях (виж discoveryKind долу).
 * Така помощникът чете само раздела или категорията си, не целия каталог.
 */
export function discoveryScope(kind: DiscoveryKind): SeriesFilter {
  if (kind === "floors" || kind === "walls" || kind === "outdoor") return { sectionId: kind };
  if (kind === "doors") return { sectionId: "doors", categoryId: "cat-70", withSubcategories: true };
  const categoryId = Object.entries(bathKinds).find(([, value]) => value === kind)?.[0];
  return { sectionId: "bath", categoryId };
}

export function discoveryKind(series: Series, tree: CategoryTree): DiscoveryKind | undefined {
  const root = tree.root(series.categoryId)?.id;
  const name = series.name.toLowerCase();
  if (series.sectionId === "floors" && root && !floorAccessories.has(root)) return "floors";
  if (series.sectionId === "walls") return "walls";
  if (series.sectionId === "doors" && root === "cat-70") return "doors";
  if (series.sectionId === "outdoor") return "outdoor";
  if (series.sectionId !== "bath") return;
  const kind = bathKinds[series.categoryId];
  if (kind === "basins" && /кухнен|смесител\s+за|сифон|аксесоар/u.test(name)) return;
  if (kind === "showers" && (!/душ\s*(?:система|комплект)|(?:душ|термостат)\s*колона|душов[аи]\s+колона|душ\s+с\s+термостат/u.test(name) || /(?:за|към)\s+душ\s+система/u.test(name))) return;
  if (kind === "tubs" && (!/ван[аи]/u.test(name) || /корито|(?:дръжка|крака?|опор[аи]|панел|параван|сифон)\s+за\s+вана/u.test(name))) return;
  if (kind === "furniture" && !/шкаф|етажерка|чекмедж/u.test(name)) return;
  return kind;
}

function matchesLook(visual: ReturnType<typeof appearance>, look?: Look) {
  if (!look) return true;
  if (look === "light-wood") return visual.tone === "light" && visual.wood;
  if (look === "stone") return visual.stone;
  return visual.tone === look;
}

function meetsNeeds(series: Series, choice: DiscoveryChoice) {
  const { underfloorHeating, moisture, durability } = series.characteristics;
  return choice.needs.every((need) => {
    if (need === "heating") return underfloorHeating?.confident && underfloorHeating.value;
    if (need === "water") return moisture?.confident && (moisture.value === "bathroom" || (choice.room !== "banya" && moisture.value === "kitchen"));
    return durability?.confident && ["family", "commercial"].includes(durability.value);
  });
}

export interface DiscoveryPick {
  series: Series;
  variant: Variant;
  why: string[];
}

/**
 * Един ред „защо“ от данните вместо общото „Под за избраното помещение“ (r4, №10): издръжливостта и влагата
 * с човешки думи, само ако са сигурни. За настилка навън скалата за влага (до „За баня“) не се показва.
 * Без сигурни данни — нищо (картата не казва празни думи).
 */
function plainFacts(series: Series, kind: DiscoveryKind): string[] {
  const { durability, moisture } = series.characteristics;
  const out: string[] = [];
  if (durability?.confident) out.push(durabilityLabels[durability.value]);
  if (moisture?.confident && moisture.value !== "none" && kind !== "outdoor") out.push(moistureLabels[moisture.value]);
  const leaf = kind === "doors" ? series.attributes["Вид на крилото"] : undefined;
  if (leaf) out.push(`Крило: ${leaf.toLowerCase()}`);
  return out;
}

function displayFamily(series: Series) {
  return `${series.brand ?? ""}|${series.name.toLowerCase()
    .replace(/\b\d+(?:[.,]\d+)?\s*[xх×/]\s*\d+(?:[.,]\d+)?(?:\s*(?:mm|cm|мм|см))?/giu, " ")
    .replace(/\s+(?:[a-z]{0,4}\d[\d.\-]{4,}[a-z0-9]*)$/iu, "")
    .replace(/\s+/gu, " ").trim()}`;
}

export function shortlist(all: Series[], tree: CategoryTree, choice: DiscoveryChoice, previews: ReadonlySet<string> = new Set()) {
  const { room, kind, look } = choice;
  if (!room || !kind) return { items: [], total: 0 };
  const ranked: { pick: DiscoveryPick; score: number }[] = [];
  for (const series of all) {
    if (series.unlisted) continue;
    if (discoveryKind(series, tree) !== kind || !meetsNeeds(series, choice)) continue;
    const fit = roomTier(series, room);
    if (!fit && !["tiles", "basins", "showers", "toilets", "tubs", "furniture"].includes(kind)) continue;
    const candidate = series.variants
      .filter((variant) => matchesLook(appearance(series, variant), look))
      .filter(({ price }) => !choice.budget || (price?.unit === "м²" && price.currency === "EUR" && price.amount <= choice.budget))
      .map((variant) => ({
        variant,
        rank: Number(!!variant.images[0]) * 3
          + Number(!!variant.price) * 2
          + Number(!!variant.tone?.confident)
          // мостра, която може да се пробва на снимка: всички карти в подбора да имат „Пробвайте на снимка“ (r4, №10)
          + Number(previews.has(variant.id)) * 4
          + Number(look === "light-wood" && toneOf(variant) === "light") * 2,
      }))
      .sort((a, b) => b.rank - a.rank)[0];
    if (!candidate) continue;
    const why = look ? [`${looks[look].label} · по ${candidate.variant.tone?.confident ? "тона в каталога" : "описанието на модела"}`] : [];
    if (choice.needs.includes("heating")) why.push("С потвърдено подово отопление");
    if (choice.needs.includes("water")) why.push("С потвърдена устойчивост на влага");
    if (choice.needs.some((need) => need === "kids" || need === "pets")) why.push("Подходящ за по-натоварен дом");
    const installation = installationOf(series, kind);
    if (installation && ["basins", "showers", "toilets", "tubs", "furniture"].includes(kind)) why.push(`Монтаж: ${installation}`);
    if (!why.length) why.push(...(kind === "tiles" ? ["Уточнете дали моделът е за под или за стена."] : plainFacts(series, kind)));
    ranked.push({ pick: { series, variant: candidate.variant, why }, score: candidate.rank + (fit === "marked" ? 5 : 0) });
  }
  ranked.sort((a, b) => b.score - a.score || a.pick.series.name.localeCompare(b.pick.series.name, "bg"));
  const items: DiscoveryPick[] = [];
  const families = new Set<string>();
  const collectionCount = new Map<string, number>();
  const brandCount = new Map<string, number>();
  // първо моделите, които могат да се пробват на снимка (r4, №10), после всички; разнообразието по марка остава
  for (const tryableOnly of previews.size ? [true, false] : [false])
  for (const limit of [1, 2, Infinity]) {
    for (const { pick } of ranked) {
      if (items.length >= discoveryLimit) break;
      if (tryableOnly && !previews.has(pick.variant.id)) continue;
      const { series } = pick;
      const family = displayFamily(series);
      if (families.has(family)) continue;
      const brand = series.brand ?? series.name.split(" ")[0] ?? "";
      const collection = series.collection ? `${brand}|${series.collection}` : family;
      if ((brandCount.get(brand) ?? 0) >= limit || (collectionCount.get(collection) ?? 0) >= (Number.isFinite(limit) ? 1 : Infinity)) continue;
      families.add(family);
      collectionCount.set(collection, (collectionCount.get(collection) ?? 0) + 1);
      brandCount.set(brand, (brandCount.get(brand) ?? 0) + 1);
      items.push(pick);
    }
  }
  return { items, total: ranked.length };
}

export function catalogLink(choice: DiscoveryChoice) {
  if (!choice.kind) return "/produkti";
  if (choice.kind !== "floors" || !choice.room) return discoveryKinds[choice.kind].href;
  const params = new URLSearchParams({ pomeshtenie: choice.room });
  if (choice.look === "light" || choice.look === "light-wood") params.set("ton", "light");
  else if (choice.look && choice.look !== "stone") params.set("ton", choice.look);
  return `/podove?${params}`;
}

export function discoverySize(series: Series, variant: Variant, kind: DiscoveryKind) {
  const { widthMm, lengthMm } = variant.format;
  const source = series.attributes["Размер"];
  const withUnit = /\d\s*(?:см|мм|cm|mm)(?!\p{L})/iu;
  if (source && withUnit.test(source)) return source;
  if ((kind === "floors" || kind === "tiles") && widthMm && lengthMm && Math.min(widthMm, lengthMm) >= 50) {
    const cm = (mm: number) => (mm / 10).toLocaleString("bg-BG");
    return `${cm(widthMm)} × ${cm(lengthMm)} см`;
  }
  // Bare bathroom numbers are ambiguous in the supplier data, frequently cm instead of mm.
  return /\d+(?:[.,]\d+)?(?:\s*[xх×]\s*\d+(?:[.,]\d+)?){0,2}\s*(?:см|мм|cm|mm)(?!\p{L})/iu.exec(series.name)?.[0];
}

export function discoveryName(series: Series, variant: Variant, kind: DiscoveryKind) {
  const full = variantName(series, variant);
  if (!["basins", "showers", "toilets", "tubs", "furniture"].includes(kind)) return full;
  const title = full
    .replace(/\s+[A-Z]{0,5}\d[\d.\-]{5,}[A-Z0-9]*$/iu, "")
    .replace(/\s+\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?){1,2}$/u, "")
    .trim();
  return title || full;
}

function installationOf(series: Series, kind: DiscoveryKind) {
  if (kind === "basins") {
    const fromName = /върху плот|стенен монтаж|(?:долно|горно) вграждане|за мебел/iu.exec(series.name)?.[0];
    if (fromName) return fromName.toLowerCase();
    const installation = series.attributes["Монтаж"];
    return installation && /плот|мебел|стен|вграждан/u.test(installation.toLowerCase()) ? installation : undefined;
  }
  return series.attributes["Монтаж"];
}

const floorNames: Record<string, string> = { parquet: "Естествен паркет", hybrid: "Хибриден паркет", vinyl: "Винил", laminate: "Ламинат", carpet: "Мокет", pvc: "Винилова настилка", linoleum: "Линолеум" };

export function discoveryMaterial(series: Series) {
  const material = series.characteristics.material;
  return material?.confident ? floorNames[material.value] : undefined;
}

export function comparisonDetails(series: Series, variant: Variant, kind: DiscoveryKind) {
  const { price } = variant;
  const face = appearance(series, variant);
  const finish = series.attributes["Покритие"];
  return {
    "Цена": priceOrAsk(price),
    "Марка": series.brand,
    "Размер": discoverySize(series, variant, kind),
    ...(kind === "floors" ? {
      "От какво е": discoveryMaterial(series),
      "Външен вид": face.tone ? `${looks[face.tone].label}${face.wood ? ", дървесен вид" : ""}` : face.wood ? "Дървесен вид" : undefined,
      "Подово отопление": series.characteristics.underfloorHeating?.confident ? series.characteristics.underfloorHeating.value ? "Подходящо" : "Неподходящо" : undefined,
      "Влага": series.characteristics.moisture?.confident
        ? { none: "За сухи помещения", kitchen: "За кухня и коридор", bathroom: "Подходящо и за баня" }[series.characteristics.moisture.value]
        : undefined,
    } : {
      "Външен вид": finish || (face.tone ? looks[face.tone].label : undefined) || (face.stone ? "Каменен вид" : undefined),
      "Монтаж": installationOf(series, kind),
      "Материал": series.attributes["Материал"],
    }),
  };
}
