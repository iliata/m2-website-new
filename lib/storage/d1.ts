/**
 * The part of the Cloudflare D1 API that the site uses, as plain interfaces: no dependency on
 * `@cloudflare/workers-types` or `@opennextjs/cloudflare`. The real binding satisfies them; the tests use a shim on
 * `node:sqlite` (lib/storage/sqlite-d1.ts).
 *
 * `batch()` runs its statements in order as ONE transaction: either all are applied or none. The stores rely on it
 * for everything that must be atomic (the inquiry number, a status change with its history row).
 *
 * No Node, no Next and no "server-only": the module is also loaded from proxy.ts.
 */

export interface D1Meta {
  /** rows written by the statement (INSERT, UPDATE, DELETE) */
  changes?: number;
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  meta: D1Meta;
}

export interface D1PreparedStatement {
  /** values: string, number or null only (no undefined, no booleans) */
  bind(...values: (string | number | null)[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

/** The name of the D1 binding in the Worker configuration */
export const d1BindingName = "DB";

const cloudflareContext = Symbol.for("__cloudflare-context__");

/**
 * The D1 binding of the current request, or null when there is none (local development, tests, a production build
 * that does not run on Cloudflare). The OpenNext adapter puts the Cloudflare context on `globalThis` under this
 * symbol; reading it here keeps the adapter out of the imports.
 *
 * Call it per request, never at module load: the context exists only while a request is served, and proxy.ts and
 * the route handlers are separate bundles.
 */
export function d1FromEnv(): D1Database | null {
  try {
    const context = (globalThis as Record<symbol, unknown>)[cloudflareContext] as { env?: Record<string, unknown> } | undefined;
    const db = context?.env?.[d1BindingName] as Partial<D1Database> | undefined;
    return db && typeof db.prepare === "function" && typeof db.batch === "function" ? (db as D1Database) : null;
  } catch {
    return null;
  }
}
