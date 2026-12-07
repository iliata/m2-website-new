/**
 * Роля на всяка снимка от каталога: „продукт“ или „сцена“ (lib/catalog/image-role.ts).
 *   вход:  малките копия от scripts/image-role-thumbs.mjs (D:/dev-cache/image-role-thumbs)
 *   изход: data/enrichment/image-roles.json  („<файл на снимката>“ → роля); чете го scripts/build-catalog.ts
 * Снимка без малко копие не влиза във файла и остава „unknown“. Никакви ръчни поправки по продукт.
 *
 *   npm run image-roles   (после npm run catalog)
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { classifyImage, imageFeatures, type ImageRole } from "../lib/catalog/image-role";

const THUMBS = "D:/dev-cache/image-role-thumbs";
const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "data/enrichment/image-roles.json");

const roles: Record<string, ImageRole> = {};
const count: Record<ImageRole, number> = { product: 0, scene: 0, unknown: 0 };
const files = existsSync(THUMBS) ? readdirSync(THUMBS).filter((file) => file.endsWith(".webp")).sort() : [];
if (!files.length && existsSync(OUT)) {
  console.log("Няма малки копия (D:/dev-cache/image-role-thumbs): data/enrichment/image-roles.json остава както е.");
  process.exit(0);
}
for (const file of files) {
  const { data, info } = await sharp(path.join(THUMBS, file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const role = classifyImage(imageFeatures(data, info.width, info.height));
  roles[file.replace(/\.webp$/u, "")] = role;
  count[role]++;
}
writeFileSync(OUT, JSON.stringify(roles, null, 0).replace(/","/gu, '",\n"') + "\n");

const catalogFile = path.join(ROOT, "data/catalog.json");
const total = existsSync(catalogFile)
  ? new Set((JSON.parse(readFileSync(catalogFile, "utf8")) as { series: { variants: { images: string[] }[] }[] }).series.flatMap((s) => s.variants.flatMap((v) => v.images))).size
  : undefined;
console.log(JSON.stringify({ measured: files.length, imagesInCatalog: total, ...count }, null, 2));
