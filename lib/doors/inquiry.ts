/**
 * Конфигурацията в запитването. Браузърът праща САМО текста за адреса (share.ts); описанието, кодовете и името
 * ги прави сървърът от данните, затова в записа няма нищо, написано от браузъра.
 * Цена в записа няма (lib/inquiries/types.ts, правило 1): пази се само дали клиентът е видял цена.
 */
import { doorUi } from "@/content/door-configurator";
import type { InquiryDoorConfig } from "@/lib/inquiries/types";
import { isComplete, optionOf } from "./engine";
import { priceSummary } from "./pricing";
import { decodeState, encodeState, hasShare } from "./share";
import { describe, priceCodes, shortName } from "./summary";
import type { DoorDataset } from "./types";

export interface ResolvedDoorConfig {
  config: InquiryDoorConfig;
  /** името на реда в запитването: „Врата по конфигурация: Sofia B.1, 15 светлосиво, 80 см“ */
  name: string;
  /** вариантът в каталога на сайта за колекцията, ако данните го сочат */
  variantId?: string;
}

/**
 * Чете конфигурацията наново срещу данните. null → текстът не е конфигурация, носи опция, която вече я няма,
 * или изборът е непълен или с противоречие: такова запитване не се приема.
 */
export function resolveDoorShare(ds: DoorDataset, share: unknown, showPrices: boolean): ResolvedDoorConfig | null {
  if (typeof share !== "string" || !hasShare(share)) return null;
  const { state, dropped } = decodeState(ds, share);
  if (dropped.length || !isComplete(ds, state)) return null;
  const prices = priceSummary(ds, state, showPrices);
  const collection = ds.collections.find((c) => c.id === optionOf(ds, "model", state.values.model)?.group);
  const codes = priceCodes(ds, state);
  return {
    config: {
      dataset: ds.id,
      share: encodeState(state),
      quantity: state.qty,
      lines: describe(ds, state).map(({ label, value, note, code, mfr }) => ({ label, value, ...(note ? { note } : {}), ...(code ? { code } : {}), ...(mfr ? { mfr } : {}) })),
      ...(codes.length ? { codes } : {}),
      priceShown: prices.mode === "hidden" ? "hidden" : prices.totalCents === null ? "partial" : "total",
      ...(ds.demo ? { demoData: true as const } : {}),
    },
    name: doorUi.itemName(shortName(ds, state)),
    ...(collection?.catalogVariantId ? { variantId: collection.catalogVariantId } : {}),
  };
}
