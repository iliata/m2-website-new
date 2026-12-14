/**
 * Какво още липсва преди пускане (docs/NEEDINFO.md): ключовете в content/needinfo.ts със стойност „[TODO]“ и всяка
 * готова страница от последната сборка, в която се вижда маркерът „[TODO: …]“.
 *
 *   npm run check:needinfo            — списъкът; завършва с 0 (за работа по време на разработка)
 *   npm run check:needinfo -- --launch — завършва с 1, ако има дори един непопълнен ключ или маркер (преди пускане)
 *
 * Страниците се четат от .open-next/assets/_html (след `npm run cf:build`), иначе от .next/server/app (след
 * `npx next build`). Без сборка се изброяват само ключовете.
 */
import fs from "node:fs";
import path from "node:path";
import { missing, needinfo, needinfoLabel, type NeedinfoKey } from "../content/needinfo";

const launch = process.argv.includes("--launch");
const keys = (Object.keys(needinfo) as NeedinfoKey[]).filter(missing);

console.log(`Непопълнени ключове в content/needinfo.ts: ${keys.length} от ${Object.keys(needinfo).length}`);
for (const key of keys) console.log(`  ${key} — ${needinfoLabel[key]}`);

const roots = [".open-next/assets/_html", ".next/server/app"].filter((dir) => fs.existsSync(dir));
const marker = /\[TODO(?::[^\]<]{0,160})?\]/g;
const pages = new Map<string, string[]>();
function walk(dir: string, root: string) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file, root);
    else if (/\.html(\.body)?$/.test(entry.name) || root.endsWith("_html")) {
      // панелът не е част от сайта за клиенти
      const shown = "/" + path.relative(root, file).replace(/\\/g, "/").replace(/(\/index)?\.html(\.body)?$/, "");
      if (shown.startsWith("/admin")) continue;
      // само видимият текст: без скриптовете с данните на страницата
      const html = fs.readFileSync(file, "utf8").replace(/<script[\s\S]*?<\/script>/g, "");
      const found = [...new Set(html.match(marker) ?? [])];
      if (found.length) pages.set(shown, found);
    }
  }
}
if (roots[0]) walk(roots[0], roots[0]);

console.log(roots[0] ? `\nСтраници с видим маркер (${roots[0]}): ${pages.size}` : "\nНяма сборка: страниците не са прегледани.");
for (const [page, found] of [...pages].sort().slice(0, 200)) console.log(`  ${page} — ${found.join(" ")}`);

if (launch && (keys.length || pages.size)) {
  console.error("\nПускането е спряно: има непопълнени данни.");
  process.exit(1);
}
