/**
 * Липсващите данни на едно място (docs/NEEDINFO.md). Всеки ред е ключ и стойност. Докато стойността е „[TODO]“,
 * сайтът показва на нейно място маркера „[TODO: какво липсва]“, а не измислен текст. Попълването е смяна на един
 * ред тук, без друг код. `npm run check:needinfo` изброява всичко непопълнено; докато има такова, сайтът не се пуска.
 */
export const TODO = "[TODO]";

export const needinfo = {
  "uslugi.kachvane": "[TODO]",
} as const satisfies Record<string, string>;

export type NeedinfoKey = keyof typeof needinfo;

/** Какво точно липсва: текстът в маркера на сайта и в docs/NEEDINFO.md */
export const needinfoLabel: Record<NeedinfoKey, string> = {
  "uslugi.kachvane": "описание на услугата „Качване до етажа“",
};

/**
 * Старият надпис на същото място, записан в текст от панела преди маркерите: при показване се заменя с маркера,
 * за да го хване проверката.
 */
export const legacyMarkers: Partial<Record<NeedinfoKey, string>> = {
  "uslugi.kachvane": "[Място за текст: описанието на услугата предстои от М2.]",
};

/** Текст от панела с вече записан стар надпис: показва се маркерът */
export function withMarkers(html: string): string {
  let out = html;
  for (const [key, old] of Object.entries(legacyMarkers) as [NeedinfoKey, string][]) if (missing(key)) out = out.split(old).join(info(key));
  return out;
}

export const missing = (key: NeedinfoKey): boolean => (needinfo[key] as string).trim() === TODO;

/** Стойността, а докато липсва: маркерът. Никога не се представя като истинска стойност. */
export const info = (key: NeedinfoKey): string => (missing(key) ? `[TODO: ${needinfoLabel[key]}]` : needinfo[key]);
