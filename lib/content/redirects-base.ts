/**
 * Старият списък с пренасочвания (`data/redirects.json`, около 8 000 реда, 1,4 MB), прочетен от диска при първото
 * търсене. Не се внася с `import`: така файлът не влиза в сборката (в Worker-а за Cloudflare беше вграден четири
 * пъти: 5,6 MB излишен код за зареждане при всяко тръгване). Само за Node: в Workers пренасочванията се четат на парчета
 * (redirect-shards.ts) и тази функция не се вика.
 *
 * Без „server-only“: чете го и proxy.ts.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { BaseRedirect } from "./redirect-table";

let base: BaseRedirect[] | null = null;

export function baseRedirects(): BaseRedirect[] {
  base ??= JSON.parse(readFileSync(path.join(process.cwd(), "data/redirects.json"), "utf8")) as BaseRedirect[];
  return base;
}
