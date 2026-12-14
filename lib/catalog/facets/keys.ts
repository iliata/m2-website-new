/**
 * Параметрите в адреса, които принадлежат на филтрите, подредбата и търсенето (чист списък, без зависимости:
 * чете го и входният файл на Worker-а). Адрес само с такива параметри има същата готова страница като адреса без
 * параметри; изборът се прилага в браузъра.
 */
export const FACET_KEYS = [
  "vid", "marka", "kolektsiya", "obekt", "za", "pomeshtenie", "ton", "izgled", "promo", "klas", "ac", "debelina",
  "shirina", "forma", "razmer", "pokritie", "montazh", "material", "funktsii", "oblik", "rakohvatki", "krilo",
  "liniya", "otvaryane", "shirina-krilo", "falts", "staklo", "razdel", "kategoria",
] as const;

export const STATE_KEYS = ["ot", "do", "merka", "podredi", "stranitsa", "bez", "snimki", "pokazi", "tarsi", "q"] as const;

const all = new Set<string>([...FACET_KEYS, ...STATE_KEYS, "bez-info"]);

/** Всички параметри в адреса са на филтрите или на търсенето */
export const onlyListingParams = (keys: Iterable<string>): boolean => {
  for (const key of keys) if (!all.has(key)) return false;
  return true;
};
