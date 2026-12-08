/**
 * Пренасочванията (301) на парчета за Cloudflare Workers. Таблицата (redirect-table.ts) се смята при сборката
 * (`npm run shards`) и се записва в малки файлове; при заявка proxy.ts чете само парчето на този адрес, не целия
 * списък: безплатният план дава 10 ms процесорно време на заявка.
 *
 *   redirects/<n>.json        { "<стар адрес>": "<нов адрес>" } — точните адреси, по кофи
 *   redirects/patterns.json   { patterns: [[шаблон, цел]…], decided: [адрес…] } — адресите със страница и решенията без цел
 *
 * Резултатът е същият като `resolveRedirect` върху цялата таблица (тестът redirect-shards.test.ts ги сравнява).
 * Чисти функции, без Next; четецът идва отвън (lib/storage/data-files.ts).
 */
import { bucketOf } from "@/lib/catalog/shards";
import type { DataReader } from "@/lib/storage/data-files";
import { PAGE, type RedirectTable } from "./redirect-table";

export const REDIRECT_BUCKETS = 64;

export const redirectShardFile = (from: string) => `redirects/${bucketOf(from, REDIRECT_BUCKETS)}.json`;
const PATTERNS_FILE = "redirects/patterns.json";

interface PatternsFile {
  patterns: [from: string, to: string][];
  decided: string[];
}

const escapeRe = (x: string) => x.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");

export function buildRedirectShards(table: RedirectTable): Map<string, string> {
  const buckets = new Map<string, Record<string, string>>();
  for (const [from, to] of table.exact) {
    const file = redirectShardFile(from);
    let bucket = buckets.get(file);
    if (!bucket) buckets.set(file, (bucket = {}));
    bucket[from] = to;
  }
  const files = new Map<string, string>();
  for (const [file, bucket] of buckets) files.set(file, JSON.stringify(bucket));
  const patterns: PatternsFile = { patterns: table.patterns.map((p) => [p.from, p.to]), decided: [...table.decided] };
  files.set(PATTERNS_FILE, JSON.stringify(patterns));
  return files;
}

export function createShardedRedirects(read: DataReader) {
  // готовите стойности, не обещанията: в Workers чакащо четене принадлежи на заявката, която го е започнала
  const buckets = new Map<string, Record<string, string>>();
  let rest: { patterns: { re: RegExp; to: string }[]; decided: Set<string> } | null = null;

  async function exact(pathname: string): Promise<string | undefined> {
    const file = redirectShardFile(pathname);
    let bucket = buckets.get(file);
    if (!bucket) {
      const text = await read(file);
      bucket = text === null ? {} : (JSON.parse(text) as Record<string, string>);
      buckets.set(file, bucket);
    }
    return Object.hasOwn(bucket, pathname) ? bucket[pathname] : undefined;
  }

  return {
    /** Целта за адрес или null: точният адрес, после разкодираният, после шаблоните със страница */
    async resolve(pathname: string): Promise<string | null> {
      let to = await exact(pathname);
      if (!to) {
        try {
          const decoded = decodeURI(pathname);
          if (decoded !== pathname) to = await exact(decoded);
        } catch {}
      }
      if (to) return to;
      if (!rest) {
        const text = await read(PATTERNS_FILE);
        const file = text === null ? { patterns: [], decided: [] } : (JSON.parse(text) as PatternsFile);
        rest = {
          patterns: file.patterns.map(([from, target]) => ({ re: new RegExp(`^${from.split(PAGE).map(escapeRe).join("\\d+")}$`), to: target })),
          decided: new Set(file.decided),
        };
      }
      if (rest.decided.has(pathname)) return null;
      return rest.patterns.find((p) => p.re.test(pathname))?.to ?? null;
    },
  };
}
