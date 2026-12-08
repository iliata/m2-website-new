/**
 * Поправя вътрешните връзки в старите статии (data/posts.json), които водят към страници, каквито новият сайт няма.
 *
 *   npm run blog:links            само отчет (нищо не се записва)
 *   npm run blog:links -- --write записва data/posts.json
 *
 * Правила (решение на собственика, DECISIONS.md):
 *   1. връзка към стар адрес на продукт или категория, за който има пренасочване към страница, която я има →
 *      адресът се сменя с новия;
 *   2. няма съответствие → текстът остава, връзката се маха.
 * Външните връзки, телефоните и имейлите не се пипат. Нито една заявка по мрежата: само таблицата на адресите на
 * новия сайт (lib/content/routes.ts) и data/redirects.json. Пуска се отново след ново изтегляне (`npm run scrape`).
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// статиите се гледат както идват от стария сайт, без публикуваното от панела на тази машина
process.env.CONTENT_DATA_FILE = path.join(process.cwd(), ".admin-local", "__няма__.json");

interface RawPost {
  id: number | string;
  slug: string;
  content: string;
}

async function main() {
  const write = process.argv.includes("--write");
  const { createRouteResolver, pathOnly } = await import("../lib/content/routes");
  const { buildRedirectTable, resolveRedirect } = await import("../lib/content/redirect-table");
  const { repairLinks } = await import("../lib/content/repair-links");

  const file = path.join(process.cwd(), "data", "posts.json");
  const text = readFileSync(file, "utf8");
  const posts = JSON.parse(text) as RawPost[];
  const redirects = JSON.parse(readFileSync(path.join(process.cwd(), "data", "redirects.json"), "utf8")) as { from: string; to: string }[];
  const table = buildRedirectTable(redirects);
  const resolver = await createRouteResolver();

  // старият адрес на продукт: /bg/item/<номер>/<име>.htm; статиите пазят само името като /produkti/<име>
  const byItemSlug = new Map<string, string>();
  for (const r of redirects) {
    const m = /^\/bg\/item\/\d+\/(.+)\.htm$/.exec(r.from);
    if (m && !byItemSlug.has(m[1])) byItemSlug.set(m[1], r.to);
  }

  /** крайният адрес, ако целта я има на новия сайт (серия под друга категория → истинският ѝ адрес) */
  const live = (target: string): string | null => {
    const p = pathOnly(target);
    if (!p) return null;
    const answer = resolver.resolve(p);
    if (answer.status === 200) return target;
    if (answer.status === 308) {
      const tail = target.slice(target.split(/[?#]/)[0].length);
      return answer.to + tail;
    }
    return null;
  };

  const decide = (href: string) => {
    const p = pathOnly(href);
    if (p === null) return { kind: "keep" as const }; // външна връзка, телефон, имейл
    const answer = resolver.resolve(p);
    if (answer.status === 200) return { kind: "keep" as const };
    if (answer.status === 308) return { kind: "rewrite" as const, to: answer.to };
    const product = /^\/produkti\/([^/]+)$/.exec(p);
    const candidate = resolveRedirect(table, p) ?? (product ? byItemSlug.get(product[1]) : undefined);
    const to = candidate ? live(candidate) : null;
    return to ? { kind: "rewrite" as const, to } : { kind: "remove" as const };
  };

  let rewritten = 0;
  let removed = 0;
  const unmapped = new Map<string, string[]>();
  const touched: string[] = [];
  for (const post of posts) {
    const res = repairLinks(post.content, decide);
    if (!res.changes.length) continue;
    touched.push(post.slug);
    for (const c of res.changes) {
      if (c.kind === "rewrite") rewritten++;
      else {
        removed++;
        unmapped.set(c.href, [...(unmapped.get(c.href) ?? []), post.slug]);
      }
    }
    post.content = res.html;
  }

  // остатъкът след поправката: вътрешни връзки, които пак не водят до страница
  let left = 0;
  for (const post of posts) {
    for (const m of post.content.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']*)["']/gi)) {
      const p = pathOnly(m[1].replace(/&amp;/g, "&"));
      if (p !== null && resolver.resolve(p).status !== 200) left++;
    }
  }

  console.log(`Статии с промяна: ${touched.length}`);
  console.log(`Сменен адрес (има пренасочване към страница): ${rewritten}`);
  console.log(`Махната връзка, текстът остава (няма съответствие): ${removed}`);
  console.log(`Останали счупени вътрешни връзки: ${left}`);
  if (unmapped.size) {
    console.log(`\nАдреси без съответствие (${unmapped.size} различни):`);
    for (const [href, where] of [...unmapped].sort((a, b) => a[0].localeCompare(b[0]))) console.log(`  ${href}  ×${where.length}  (${[...new Set(where)].join(", ")})`);
  }
  if (write && (rewritten || removed)) {
    const eol = text.includes("\r\n") ? "\r\n" : "\n";
    const indent = /^\[\r?\n( +)/.exec(text)?.[1].length ?? 2;
    writeFileSync(file, JSON.stringify(posts, null, indent).replace(/\n/g, eol) + (text.endsWith("\n") ? eol : ""), "utf8");
    console.log("\nЗаписано: data/posts.json");
  } else if (!write) console.log("\nСамо отчет. За запис: npm run blog:links -- --write");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
