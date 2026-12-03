/**
 * Помощникът за избор на началната страница: три въпроса на обикновен език.
 * Стойностите съвпадат с характеристиките от Фаза 2 (помещения, издръжливост, влага, подово отопление, цвят),
 * за да може Фаза 3 да ги ползва директно.
 */
import { rooms, type RoomId } from "./rooms";

export type NeedId = "pets" | "kids" | "heating" | "water";
export type ToneId = "white" | "light" | "natural" | "grey" | "dark";

export const finderQuestions = {
  room: { title: "1. За коя стая е?", options: rooms.map((r) => ({ id: r.id, label: r.label })) },
  needs: {
    title: "2. Какво е важно за вас?",
    options: [
      { id: "pets", label: "Домашни любимци" },
      { id: "kids", label: "Малки деца" },
      { id: "heating", label: "Подово отопление" },
      { id: "water", label: "Влага и вода" },
    ] satisfies { id: NeedId; label: string }[],
  },
  tone: {
    title: "3. Какъв цвят ви харесва?",
    options: [
      { id: "white", label: "Бял" },
      { id: "light", label: "Светъл" },
      { id: "natural", label: "Естествен" },
      { id: "grey", label: "Сив" },
      { id: "dark", label: "Тъмен" },
    ] satisfies { id: ToneId; label: string }[],
  },
} as const;

export const finderDefaults: { room: RoomId; needs: NeedId[]; tone: ToneId } = {
  room: "hol",
  needs: ["pets"],
  tone: "natural",
};
