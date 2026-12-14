/**
 * Колекциите в Баня за страниците (DECISIONS.md № 139): сметнати веднъж за заявка. Адресите са в collection-paths.ts.
 */
import { cache } from "react";
import { catalog } from "./index";
import { collectionsWithPages } from "./collection-paths";
import { CategoryTree } from "./routes";

export { COLLECTION_SEGMENT, collectionHref } from "./collection-paths";

export const loadCollections = cache(async () => {
  const tree = new CategoryTree(await catalog.categories());
  const { collections, bySeries } = collectionsWithPages(tree, await catalog.listSeries());
  return { tree, collections, byPath: new Map(collections.map(({ collection, href }) => [href, collection])), hrefOf: new Map(collections.map(({ collection, href }) => [collection, href])), bySeries };
});
