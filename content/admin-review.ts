/** Текстовете на вътрешната страница за преглед на данните /admin-pregled (преглед В9). Само на компютъра. */
export const adminReviewText = {
  title: "Преглед на данните",
  lead: "Едно предложение наведнъж. Отговорите се пазят в data/review/answers.csv. Когато свършите, кажете ми — пускам npm run catalog и те влизат в сайта.",
  progress: (n: number, total: number, answered: number) =>
    `${n.toLocaleString("bg-BG")} от ${total.toLocaleString("bg-BG")} · отговорени ${answered.toLocaleString("bg-BG")}`,
  proposed: "Предложено",
  why: "Защо",
  current: "Вашият отговор досега",
  yes: "Да, вярно е",
  no: "Не, махнете го",
  fix: "Не, правилното е:",
  skip: "Пропусни",
  prev: "Предишно",
  noPhoto: "Няма снимка",
  done: "Няма повече предложения за преглед.",
  empty: "Списъкът за преглед е празен. Пуснете npm run catalog.",
  product: "Към продукта",
} as const;
