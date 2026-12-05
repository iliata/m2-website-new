/**
 * Помощникът за избор (решение 12, Фаза 3): кои подове стават за стаята и защо.
 * Само сигурни данни: условие, за което не знаем, не се смята за изпълнено — такива серии отиват
 * в „Почти подходящи“ с ясно кое не знаем.
 */
import { durabilityLabels, moistureLabels, roomLabels, toneLabels } from "@/content/characteristics";
import type { NeedId, ToneId } from "@/content/finder";
import { type RoomId, roomTypeReason } from "@/content/rooms";
import { recommendedRank, toneMatch } from "./query";
import { roomFit, roomTier } from "./rooms";
import type { Series } from "./types";

export interface HelperAnswers {
  room: RoomId;
  needs: NeedId[];
  tone?: ToneId;
}

type Check = { ok: "yes" | "no" | "unknown"; reason?: string; unknownLabel: string };

function checksFor(s: Series, a: HelperAnswers): Check[] {
  const c = s.characteristics;
  const out: Check[] = [];
  const tier = roomTier(s, a.room);
  out.push({
    ok: roomFit(s, a.room),
    reason: tier === "type" ? roomTypeReason(a.room) : `За ${roomLabels[a.room].toLowerCase()}`,
    unknownLabel: "за кои помещения е",
  });
  if (a.needs.includes("pets") || a.needs.includes("kids")) {
    const d = c.durability?.confident ? c.durability.value : null;
    out.push({
      ok: !d ? "unknown" : d === "family" || d === "commercial" ? "yes" : "no",
      reason: d ? durabilityLabels[d] : undefined,
      unknownLabel: "колко е издръжлив",
    });
  }
  if (a.needs.includes("heating")) {
    const h = c.underfloorHeating?.confident ? c.underfloorHeating.value : null;
    out.push({ ok: h === null ? "unknown" : h ? "yes" : "no", reason: "С подово отопление", unknownLabel: "подовото отопление" });
  }
  if (a.needs.includes("water")) {
    const m = c.moisture?.confident ? c.moisture.value : null;
    // за баня — само „за баня“; за другите стаи стига и „за кухня и коридор“
    const good = a.room === "banya" ? m === "bathroom" : m === "bathroom" || m === "kitchen";
    out.push({ ok: !m ? "unknown" : good ? "yes" : "no", reason: m ? moistureLabels[m] : undefined, unknownLabel: "влагата" });
  }
  if (a.tone) {
    out.push({ ok: toneMatch(s, a.tone), reason: `${toneLabels[a.tone]} цвят`, unknownLabel: "цвета" });
  }
  return out;
}

export interface HelperItem {
  series: Series;
  /** „За хол · За дом с деца и домашни любимци · Естествен цвят“ */
  why: string;
  /** Какво не знаем (само при „Почти подходящи“) */
  unknown: string[];
  /** Без пълна информация: не знаем за 2+ условия или нищо не е сигурно (преглед В4) — най-отдолу */
  partial: boolean;
}

/**
 * „Почти подходящи“ се връщат винаги (преглед В4: нищо не изчезва). Редът: не знаем за едно условие → после
 * „без пълна информация“ (2+ неизвестни или нищо сигурно).
 */
export function helperResults(all: Series[], a: HelperAnswers): { matches: HelperItem[]; almost: HelperItem[] } {
  const matches: HelperItem[] = [];
  const almost: HelperItem[] = [];
  for (const s of all) {
    const checks = checksFor(s, a);
    if (checks.some((c) => c.ok === "no")) continue;
    const why = checks.filter((c) => c.ok === "yes" && c.reason).map((c) => c.reason!).join(" · ");
    const unknown = checks.filter((c) => c.ok === "unknown").map((c) => c.unknownLabel);
    if (!unknown.length) matches.push({ series: s, why, unknown, partial: false });
    else almost.push({ series: s, why, unknown, partial: unknown.length >= 2 || !why });
  }
  // отбелязаните стаи — първи (Фаза 5), после подходящият вид
  const tier = (x: HelperItem) => (roomTier(x.series, a.room) === "marked" ? 0 : 1);
  const rank = (x: HelperItem, y: HelperItem) => {
    if (tier(x) !== tier(y)) return tier(x) - tier(y);
    const ra = recommendedRank(x.series);
    const rb = recommendedRank(y.series);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return x.unknown.length - y.unknown.length || x.series.name.localeCompare(y.series.name, "bg");
  };
  matches.sort(rank);
  almost.sort((x, y) => Number(x.partial) - Number(y.partial) || x.unknown.length - y.unknown.length || rank(x, y));
  return { matches, almost };
}
