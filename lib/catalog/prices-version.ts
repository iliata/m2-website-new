/**
 * Датата, към която са цените от стария сайт (DECISIONS.md № 140). Записва я `npm run prices:refresh-old-site -- --apply`
 * в data/prices/version.json; предишните стойности са в data/prices/history/.
 */
import version from "@/data/prices/version.json";

/** „2026-12-14“ */
export const pricesAsOf: string = version.asOf;

/** „14.12.2026“ */
export const pricesAsOfText: string = pricesAsOf.split("-").reverse().join(".");
