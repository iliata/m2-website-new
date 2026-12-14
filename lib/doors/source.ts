/**
 * Откъде идват данните на конфигуратора на сървъра. Вграденият набор е `@door-data`: в хранилището той сочи демо
 * набора; със `M2_DOOR_DATA=public` сборката вгражда `.door-data/public.json` (крайните цени от ценовите отчети,
 * next.config.ts). Преди това тук беше само файлът в хранилището (демо наборът с измислени цени);
 * при разработка `M2_DOOR_DATA_FILE` сочи друг файл на диска (напр. примерния набор от истинска поръчка, който
 * стои извън git). Зареждането през панела идва по-късно и ще смени само тази функция.
 *
 * Наборът се проверява преди да стигне до клиента (dataset.ts); набор с грешки не се ползва.
 */
import bundled from "@door-data";
import { validateDataset } from "./dataset";
import { withoutPrices } from "./pricing";
import type { DoorDataset } from "./types";

let cached: { key: string; dataset: DoorDataset } | null = null;

function checked(raw: unknown, from: string): DoorDataset {
  const result = validateDataset(raw);
  if (!result.ok) throw new Error(`Данните на конфигуратора (${from}) имат грешки: ${result.errors.slice(0, 5).join("; ")}`);
  return result.dataset;
}

export async function loadDoorDataset(): Promise<DoorDataset> {
  const local = process.env.NODE_ENV !== "production";
  const file = local ? (process.env.M2_DOOR_DATA_FILE ?? "") : "";
  // местен режим на панела: публикуваното през „Каталог → Врати“ има предимство пред вградения набор
  if (local && !file) {
    const { readPublishedDoorData } = await import("./admin-store");
    const published = await readPublishedDoorData();
    if (published) return published.dataset;
  }
  if (cached?.key === file) return cached.dataset;
  let dataset: DoorDataset;
  if (file) {
    const { readFile } = await import("node:fs/promises");
    dataset = checked(JSON.parse(await readFile(file, "utf8")), "M2_DOOR_DATA_FILE");
  } else dataset = checked(bundled, "вграденият набор");
  cached = { key: file, dataset };
  return dataset;
}

/**
 * Показват ли се цени в конфигуратора (DECISIONS.md № 99). Изключено по подразбиране: включва се с
 * `M2_DOOR_CONFIG_PRICES=1`, когато собственикът потвърди формулата.
 */
export const showDoorPrices = (): boolean => process.env.M2_DOOR_CONFIG_PRICES === "1";

/**
 * Отворен ли е конфигураторът. С демо данни (измислени цени) той се показва само при разработка и на пробния сайт
 * (сборката му е с `M2_NOINDEX=1`); на истинския сайт страницата дава 404 и бутонът на вратите липсва, докато не
 * се заредят истински данни (docs/LAUNCH.md).
 */
export const doorConfiguratorOpen = (ds: Pick<DoorDataset, "demo">): boolean => !ds.demo || process.env.NODE_ENV !== "production" || process.env.M2_NOINDEX === "1";

/** Наборът за браузъра: без ценовата листа, когато цените са изключени, за да не стигат до клиента изобщо */
export async function doorDatasetForClient(): Promise<{ dataset: DoorDataset; showPrices: boolean }> {
  const dataset = await loadDoorDataset();
  const showPrices = showDoorPrices();
  return { dataset: showPrices ? dataset : withoutPrices(dataset), showPrices };
}
