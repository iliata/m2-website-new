/**
 * Изборът в помощника (помещение, вид, вкус, бюджет, условия) и адресите му. Чисти функции без каталога: ползват се
 * и в браузъра (components/discovery/FinderResults.tsx), затова са отделно от подбора в discovery.ts.
 */
import { rooms, type RoomId } from "@/content/rooms";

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
export type Need = "heating" | "water" | "pets" | "kids";
export type Params = Record<string, string | string[] | undefined>;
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

export function catalogLink(choice: DiscoveryChoice) {
  if (!choice.kind) return "/produkti";
  if (choice.kind !== "floors" || !choice.room) return discoveryKinds[choice.kind].href;
  const params = new URLSearchParams({ pomeshtenie: choice.room });
  if (choice.look === "light" || choice.look === "light-wood") params.set("ton", "light");
  else if (choice.look && choice.look !== "stone") params.set("ton", choice.look);
  return `/podove?${params}`;
}
