/**
 * Конфигурацията като текст за адреса: `/konfigurator-vrati?m=sofia-b1&c=15&w=80&s=right&…`.
 * Връзката носи само id на избраните опции, дебелината на стената и броя. Без име, телефон и цени.
 * Същият текст се изпраща със запитването: сървърът го чете наново срещу данните и сам прави описанието.
 */
import { emptyState, optionOf, settle } from "./engine";
import { MAX_QTY, WALL_MM, type DoorDataset, type DoorState, type ParamId } from "./types";

/** Кратките имена в адреса. Ред на изписване = ред на стъпките. */
const KEYS: readonly [ParamId, string][] = [
  ["leafCount", "lc"],
  ["construction", "k"],
  ["model", "m"],
  ["colourMode", "cm"],
  ["colour", "c"],
  ["colour2", "c2"],
  ["width", "w"],
  ["passiveModel", "pm"],
  ["passiveWidth", "pw"],
  ["height", "h"],
  ["side", "s"],
  ["rebate", "r"],
  ["frameType", "f"],
  ["frameColour", "fc"],
  ["architrave", "ar"],
  ["slidingSystem", "sl"],
  ["lockFunction", "l"],
  ["lock", "lk"],
  ["handleModel", "hm"],
  ["handleColour", "hc"],
  ["glass", "g"],
  ["hinges", "hn"],
  ["ventilation", "vn"],
  ["edge", "e"],
  ["application", "a"],
];
const EXTRAS = "x";
const WALL = "t";
const QTY = "q";
/** параметрите, попълнени по подразбиране (клиентът не ги е пипал): след отваряне пак следват другите избори */
const AUTO = "auto";

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

export const SHARE_MAX = 900;

/** Текстът за адреса, без „?“ */
export function encodeState(state: DoorState): string {
  const q = new URLSearchParams();
  const auto: string[] = [];
  for (const [param, key] of KEYS) {
    const v = state.values[param];
    if (!v || !ID.test(v)) continue;
    q.set(key, v);
    if (!state.touched.includes(param)) auto.push(key);
  }
  const extras = state.extras.filter((x) => ID.test(x));
  if (extras.length) q.set(EXTRAS, extras.join("."));
  if (state.wallMm !== null) q.set(WALL, String(state.wallMm));
  if (state.qty > 1) q.set(QTY, String(state.qty));
  if (auto.length) q.set(AUTO, auto.join("."));
  return q.toString();
}

export interface Decoded {
  state: DoorState;
  /** кратките имена на избори от връзката, които вече ги няма в данните */
  dropped: string[];
}

/**
 * Обратното. Непознатите опции се пропускат и се връщат в `dropped`, за да се каже на клиента. Опция, която
 * съществува, но вече е несъвместима, ОСТАВА: показва се като противоречие (engine.ts, правило 2).
 */
export function decodeState(ds: DoorDataset, text: unknown): Decoded {
  const state = emptyState();
  const dropped: string[] = [];
  if (typeof text !== "string" || !text || text.length > SHARE_MAX) return { state: settle(ds, state), dropped };
  const q = new URLSearchParams(text);
  const auto = new Set((q.get(AUTO) ?? "").split("."));
  for (const [param, key] of KEYS) {
    const v = q.get(key);
    if (!v) continue;
    if (!ID.test(v) || !optionOf(ds, param, v)) {
      dropped.push(key);
      continue;
    }
    state.values[param] = v;
    if (!auto.has(key)) state.touched.push(param);
  }
  const extras = (q.get(EXTRAS) ?? "").split(".").filter(Boolean);
  for (const x of extras) {
    if (ID.test(x) && optionOf(ds, "extras", x)) {
      if (!state.extras.includes(x)) state.extras.push(x);
    } else dropped.push(EXTRAS);
  }
  if (state.extras.length) state.touched.push("extras");
  const wall = Number(q.get(WALL));
  if (q.get(WALL) && Number.isInteger(wall) && wall >= WALL_MM.min && wall <= WALL_MM.max) state.wallMm = wall;
  const qty = Number(q.get(QTY));
  if (q.get(QTY) && Number.isInteger(qty) && qty >= 1 && qty <= MAX_QTY) state.qty = qty;
  return { state: settle(ds, state), dropped };
}

/**
 * Изборът от параметрите на адреса (Next ги дава като обект) обратно като текст за `decodeState`. Чужди параметри
 * не пречат: четат се само познатите ключове.
 */
export function shareFromParams(params: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (typeof value === "string" && value.length <= 200) q.set(key, value);
  const text = q.toString();
  return text.length <= SHARE_MAX ? text : "";
}

/** Началото на id на врата от конфигуратора в „Моят проект“ (lib/project/state.ts) */
export const DOOR_ITEM_PREFIX = "door-";

/** Кратко id на конфигурацията за „Моят проект“: една и съща конфигурация дава едно и също id (FNV-1a) */
export function shareId(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${DOOR_ITEM_PREFIX}${h.toString(36)}`;
}

/** Има ли в адреса нещо от конфигуратора */
export const hasShare = (text: string): boolean => {
  const q = new URLSearchParams(text);
  return KEYS.some(([, key]) => q.has(key));
};
