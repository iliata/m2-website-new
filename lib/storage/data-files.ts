/**
 * Четене на готовите файлове с данни (парчетата на каталога и сметнатото предварително, `npm run shards`).
 *
 * - В Cloudflare Workers няма диск: файловете са статични файлове на сайта под `/_data/` и се четат през връзката
 *   `ASSETS`. Отвън не се виждат: входният файл на Worker-а (`cloudflare/worker.ts`) връща 404 за `/_data/*`.
 * - В Node (разработка, тестове, `next start`) се четат от папката `.shards/` (или `M2_SHARD_DIR`).
 *
 * Без „server-only“ и без Next: ползва се и от proxy.ts, и от скриптовете.
 */

/** Папката с данните сред статичните файлове на Worker-а */
export const DATA_PREFIX = "/_data/";

interface AssetsBinding {
  fetch(input: string | Request): Promise<Response>;
}

/** Връзките на Worker-а, както ги оставя @opennextjs/cloudflare; undefined извън Workers */
export function cloudflareEnv(): Record<string, unknown> | undefined {
  const context = (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] as { env?: Record<string, unknown> } | undefined;
  return context?.env;
}

export type DataReader = (name: string) => Promise<string | null>;

async function fromAssets(assets: AssetsBinding, name: string): Promise<string | null> {
  // адресът е само за да има хост: връзката ASSETS гледа пътя
  const response = await assets.fetch(`https://assets.local${DATA_PREFIX}${name}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Data file ${name}: ${response.status}`);
  return response.text();
}

async function fromDisk(name: string): Promise<string | null> {
  const [{ readFile }, path] = await Promise.all([import("node:fs/promises"), import("node:path")]);
  const dir = process.env.M2_SHARD_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), ".shards");
  try {
    return await readFile(/*turbopackIgnore: true*/ path.join(dir, name), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Текстът на файла или null, ако го няма */
export const readDataFile: DataReader = (name) => {
  const assets = cloudflareEnv()?.ASSETS as AssetsBinding | undefined;
  return assets ? fromAssets(assets, name) : fromDisk(name);
};

/** Каталогът се чете на парчета (в Workers винаги; в Node при `M2_CATALOG=shards`) */
export const shardMode = () => process.env.M2_CATALOG === "shards";

/** Имената на сметнатото предварително (`derived/<име>.json`); скриптът `npm run shards` ги записва всичките */
export type DerivedName = "visualizer-floors" | "studio-materials" | "studio-rooms" | "picker-rooms-4";

/**
 * Резултат, който зависи само от каталога и файловете на сайта, не от заявката. На парчета се чете готов
 * (сметнат при `npm run shards`), иначе се смята на място.
 */
export async function derived<T>(name: DerivedName, compute: () => Promise<T>): Promise<T> {
  if (!shardMode()) return compute();
  // Файлът не се сменя между две качвания: разчита се веднъж на работещ екземпляр. Пази се готовата стойност, не
  // обещанието: в Workers чакащо четене принадлежи на заявката, която го е започнала, и друга не може да го чака.
  if (derivedMemo.has(name)) return derivedMemo.get(name) as T;
  const text = await readDataFile(`derived/${name}.json`);
  if (text === null) throw new Error(`Derived data is missing: ${name}`);
  const value = JSON.parse(text) as T;
  derivedMemo.set(name, value);
  return value;
}

const derivedMemo = new Map<DerivedName, unknown>();
