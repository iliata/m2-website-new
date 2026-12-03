const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht",
  ъ: "a", ь: "y", ю: "yu", я: "ya", ё: "yo", ы: "y", э: "e",
};

/** Обтекаема система за транслитерация (Закон за транслитерацията, 2009) → адрес. */
export function slugify(input: string): string {
  // „ия“ в края на дума → „ia“. `\b` не работи с кирилица в JS, затова изричен край на дума.
  const lower = input.toLowerCase().replace(/ия(?=$|[^а-яёa-z0-9])/g, "ia");
  let out = "";
  for (const ch of lower) out += TRANSLIT[ch] ?? ch;
  return out
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[®™©]/g, "")
    .replace(/&/g, " i ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}
