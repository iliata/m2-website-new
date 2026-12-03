/** Логиката на помощника на началната страница: обобщението „Търсим: …“ и адресът към резултатите. */
import { finderDefaults, finderQuestions, type NeedId, type ToneId } from "@/content/finder";
import type { RoomId } from "@/content/rooms";

export interface FinderAnswers {
  room: RoomId;
  needs: NeedId[];
  tone: ToneId;
}

const labelOf = <T extends string>(options: readonly { id: T; label: string }[], id: T) =>
  options.find((o) => o.id === id)?.label.toLowerCase() ?? "";

export function finderSummary({ room, needs, tone }: FinderAnswers): string {
  const needOpts = finderQuestions.needs.options;
  const orderedNeeds = needOpts.filter((o) => needs.includes(o.id)).map((o) => o.label.toLowerCase());
  return [labelOf(finderQuestions.room.options, room), ...orderedNeeds, `${labelOf(finderQuestions.tone.options, tone)} тон`].join(" · ");
}

export function finderHref(base: string, { room, needs, tone }: FinderAnswers): string {
  const params = new URLSearchParams({ pomeshtenie: room });
  const ordered = finderQuestions.needs.options.filter((o) => needs.includes(o.id)).map((o) => o.id);
  if (ordered.length) params.set("nuzhdi", ordered.join(","));
  params.set("ton", tone);
  return `${base}?${params.toString()}`;
}

/** Отговорите от адреса (?pomeshtenie=&nuzhdi=&ton=); null, ако стаята липсва или е непозната */
export function parseFinder(params: Record<string, string | string[] | undefined>): FinderAnswers | null {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const room = finderQuestions.room.options.find((o) => o.id === one(params.pomeshtenie))?.id;
  if (!room) return null;
  const needIds = finderQuestions.needs.options.map((o) => o.id) as NeedId[];
  const needs = (one(params.nuzhdi) ?? "").split(",").filter((x): x is NeedId => needIds.includes(x as NeedId));
  const tone = finderQuestions.tone.options.find((o) => o.id === one(params.ton))?.id ?? finderDefaults.tone;
  return { room, needs, tone };
}
