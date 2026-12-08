/**
 * Единственият вход към продуктите за страниците (правило 9). Сега JSON, по-късно Gensoft (INTEGRATIONS.md).
 * `catalog` е това, което вижда публичният сайт: данните от източника с публикуваните полета на сайта върху тях
 * (site-source.ts). `sourceCatalog` е източникът без тях: ползва го само панелът, за да покаже кое откъде идва.
 */
import { readDataFile, shardMode } from "@/lib/storage/data-files";
import { jsonCatalog } from "./json-source";
import { createShardSource } from "./shard-source";
import { createSiteSource } from "./site-source";
import type { CatalogSource } from "./types";

/**
 * В Cloudflare Workers (и при `M2_CATALOG=shards`) каталогът се чете на парчета (lib/catalog/shards.ts): там няма
 * диск и една заявка няма време да разчете целия файл. Изборът е при всяко четене, не при зареждане на модула:
 * `next build` рисува статичните страници от целия файл, а готовият сайт чете парчетата.
 */
const shards = createShardSource(readDataFile);
const pick = (): CatalogSource => (shardMode() ? shards : jsonCatalog);

export const sourceCatalog: CatalogSource = {
  categories: () => pick().categories(),
  listSeries: (filter) => pick().listSeries(filter),
  getSeries: (slug) => pick().getSeries(slug),
  getVariant: (id) => pick().getVariant(id),
  findByCode: (code) => pick().findByCode(code),
  sectionRoots: (sectionId) => pick().sectionRoots(sectionId),
  searchDocs: (sectionId) => pick().searchDocs(sectionId),
};
export const catalog = createSiteSource(sourceCatalog);
