import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Публичните връзки не зареждат страници предварително (DECISIONS.md № 146). Готовите данни за преход са цели страници;
 * предварителното зареждане на Next иска отделни части и при получена цяла страница повтаряше заявката без край
 * (стотици заявки в минута от страницата на продукт, 23.12). Затова всяка <Link> извън панела е с prefetch={false}.
 */
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  if (entry.isDirectory()) return entry.name === "admin" ? [] : files(full);
  return entry.name.endsWith(".tsx") ? [full] : [];
});

describe("public links", () => {
  it("never prefetch", () => {
    const missing: string[] = [];
    for (const file of [...files("app"), ...files("components")]) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(/<Link\b/gu)) {
        const rest = text.slice(match.index, match.index + 1500);
        const end = Math.min(...["</Link>", "<Link ", "\n\n"].map((mark) => { const at = rest.indexOf(mark, 5); return at < 0 ? rest.length : at; }));
        if (!rest.slice(0, end).includes("prefetch={false}")) missing.push(`${file.replace(/\\/gu, "/")}:${text.slice(0, match.index).split("\n").length}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
