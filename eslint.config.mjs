/**
 * ESLint с настройките на Next.js (преглед, т. 15).
 *
 * Проектът ползва TypeScript 7 (бързият компилатор), който още няма програмен интерфейс за JavaScript.
 * typescript-eslint се нуждае от него, затова само за ESLint „typescript“ се подменя с TypeScript 5.9
 * (пакетът typescript-5 в devDependencies). Проверката на типовете (`npm run typecheck`) остава с TypeScript 7.
 */
import Module from "node:module";
import { defineConfig, globalIgnores } from "eslint/config";

const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === "typescript" || request.startsWith("typescript/")) request = request.replace(/^typescript/, "typescript-5");
  return resolve.call(this, request, ...rest);
};

const { default: nextVitals } = await import("eslint-config-next/core-web-vitals");
const { default: nextTs } = await import("eslint-config-next/typescript");

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "node_modules/**", "_start/**", "_backup/**", ".tmp/**", ".claude/**", ".scrape-cache/**", "graphify-out/**", "screenshots/**", "review-screenshots/**", "public/visualizer/seg/**", ".next-prod/**", ".next-*/**", ".open-next/**", ".wrangler/**", ".shards/**", "next-env.d.ts"]),
]);
