/**
 * Продуктите Barański от стария сайт, които вече ги няма в каталога (решение № 125): старият им номер → новият адрес.
 * Вратата води към страницата на колекцията си, касата или плъзгащата система към вратите Barański от същата линия.
 * Файлът се прави от `npm run redirects`. Ползва го proxy.ts за /bg/item/<номер>/… и за постоянната връзка
 * /p/e/<номер>, защото тези номера вече не са в каталожния индекс.
 */
import links from "@/data/door-replaced-links.json";

const table: Record<string, string> = links;

export const replacedDoorPath = (legacyElem: string): string | null => (Object.hasOwn(table, legacyElem) ? table[legacyElem] : null);
