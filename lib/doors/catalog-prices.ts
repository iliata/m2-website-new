/**
 * Цените на генерираните серии на Barański в каталога (решение № 125): „от X € с ДДС“ за всеки модел врата и цената
 * на всяка дръжка. В `data/catalog.json` цени за тях НЯМА: слагат се при зареждане на каталога от набора с крайните
 * цени на конфигуратора, който е извън git. Така нова ценова листа сменя цените без нов каталог, а в хранилището не
 * влиза нито една цена на доставчика.
 *
 * Откъде е наборът (същият файл, който чете конфигураторът, lib/doors/source.ts):
 * - скриптовете на сборката с `M2_DOOR_DATA=public` (`npm run shards`) → `.door-data/public.json` от диска;
 * - при разработка `M2_DOOR_DATA_FILE` → посоченият файл;
 * - иначе наборът, вграден в сборката (`@door-data`); с демо набора всичко остава „Цена при запитване“.
 * Цените се слагат само с `M2_DOOR_CONFIG_PRICES=1`, както в конфигуратора.
 */
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Series } from "@/lib/catalog/types";
import { applyDoorPrices, isGeneratedDoorSeries } from "./catalog-products";
import { validateDataset } from "./dataset";
import { loadDoorDataset, showDoorPrices } from "./source";
import type { DoorDataset } from "./types";

/** Файлът на диска, когато е посочен изрично: при разработка и в скриптовете на сборката (`npm run shards`) */
function datasetFile(): string | null {
  if (process.env.NODE_ENV !== "production" && process.env.M2_DOOR_DATA_FILE) return process.env.M2_DOOR_DATA_FILE;
  return process.env.M2_DOOR_DATA === "public" ? path.join(process.cwd(), ".door-data/public.json") : null;
}

async function dataset(): Promise<DoorDataset | null> {
  const file = datasetFile();
  if (file) {
    const raw = await readFile(file, "utf8").catch(() => null);
    if (raw === null) return null;
    const result = validateDataset(JSON.parse(raw));
    return result.ok ? result.dataset : null;
  }
  // готовият сайт: наборът, вграден в сборката (същият, с който работи конфигураторът)
  return loadDoorDataset().catch(() => null);
}

export async function withDoorPrices(series: Series[]): Promise<Series[]> {
  if (!showDoorPrices() || !series.some(isGeneratedDoorSeries)) return series;
  const ds = await dataset();
  // набор с грешки или демо набор не дава цени на каталога
  return !ds || ds.demo ? series : applyDoorPrices(series, ds);
}
