/**
 * Справочникът по вариант за страниците с личен избор (сравнението, споделеният проект и печатът му): статични файлове
 * `/idx/v.<кофа>.json`, които браузърът чете сам (DECISIONS.md № 146). Тук са само ключовете и видът на данните, без
 * каталога, за да влиза файлът и в браузъра.
 */
export const LOOKUP_FILE = "v";
export const LOOKUP_BUCKETS = 128;

/** Редът за един вариант. Нищо, което да не е на публичните страници. */
export interface LookupEntry {
  /** името с цвета, както е в „Моят проект“ */
  n: string;
  /** кодът */
  c: string;
  /** размерът за хората, ако данните го носят */
  s?: string;
  /** адресът на продукта */
  h: string;
  /** снимката */
  i?: string;
  /** видът за сравнение (под, плочки, врата…); без него продуктът не се сравнява */
  k?: string;
  /** името в сравнението и в помощника */
  d?: string;
  /** редовете на сравнението: показател → стойност */
  t?: Record<string, string>;
  /** може да се пробва на снимка във визуализатора */
  y?: 1;
}

export interface LookupFile {
  v: 1;
  items: Record<string, LookupEntry>;
}

/** Кофата на варианта: постоянна за едно id (FNV-1a), две шестнайсетични цифри */
export function lookupBucket(id: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  return ((hash >>> 0) % LOOKUP_BUCKETS).toString(16).padStart(2, "0");
}

export const lookupFileName = (bucket: string) => `${LOOKUP_FILE}.${bucket}`;

/** Допустимо id на вариант в адрес */
export const VARIANT_ID = /^[\w-]{1,60}$/u;

/** Чете редовете за няколко варианта: по един файл за всяка различна кофа. Липсващите просто ги няма в отговора. */
export async function fetchVariants(ids: readonly string[], signal?: AbortSignal): Promise<Record<string, LookupEntry>> {
  const buckets = [...new Set(ids.filter((id) => VARIANT_ID.test(id)).map(lookupBucket))];
  const files = await Promise.all(buckets.map(async (bucket) => {
    const response = await fetch(`/idx/${lookupFileName(bucket)}.json`, { signal });
    if (!response.ok) throw new Error(`idx ${response.status}`);
    return (await response.json()) as LookupFile;
  }));
  const out: Record<string, LookupEntry> = {};
  for (const id of ids) for (const file of files) if (file.items[id]) out[id] = file.items[id];
  return out;
}

/** Файлът на помощника за едно помещение и вид: готовите подбори за всяко съчетание от вкус, бюджет и условия */
export const FINDER_FILE = "finder";
export const finderFileName = (room: string, kind: string) => `${FINDER_FILE}.${room}.${kind}`;
/** Ключът на едно съчетание: вкус | бюджет | условията по азбучен ред */
export const finderKey = (choice: { look?: string; budget?: number; needs: readonly string[] }) =>
  `${choice.look ?? ""}|${choice.budget ?? ""}|${[...choice.needs].sort().join(",")}`;

/** Една карта в помощника */
export interface FinderCard {
  id: string;
  seriesId: string;
  seriesName: string;
  colorName?: string;
  code: string;
  href: string;
  /** името на варианта (за сравнението и сърцето) */
  name: string;
  /** името, което се показва в картата */
  title: string;
  price?: string;
  context?: string;
  image?: string;
  /** може да се пробва на снимка */
  tryable?: 1;
}

export interface FinderFile {
  v: 1;
  cards: Record<string, FinderCard>;
  /** съчетание → подборът: id на варианта и редовете „защо“ */
  picks: Record<string, [string, ...string[]][]>;
}
