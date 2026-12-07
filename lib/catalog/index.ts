/**
 * Единственият вход към продуктите за страниците (правило 9). Сега JSON, по-късно Gensoft (INTEGRATIONS.md).
 * `catalog` е това, което вижда публичният сайт: данните от източника с публикуваните полета на сайта върху тях
 * (site-source.ts). `sourceCatalog` е източникът без тях: ползва го само панелът, за да покаже кое откъде идва.
 */
import { jsonCatalog } from "./json-source";
import { createSiteSource } from "./site-source";

export const sourceCatalog = jsonCatalog;
export const catalog = createSiteSource(jsonCatalog);
