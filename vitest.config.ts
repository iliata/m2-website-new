import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@door-data": path.resolve(import.meta.dirname, "data/door-configurator/demo.json"), "@": path.resolve(import.meta.dirname) } },
  test: {
    include: ["**/*.test.ts"],
    exclude: ["node_modules", ".next", "_start", ".scrape-cache", ".open-next", ".wrangler"],
  },
});
