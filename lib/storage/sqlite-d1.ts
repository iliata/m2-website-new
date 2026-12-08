/**
 * FOR TESTS ONLY: the D1 interface (d1.ts) on an in-memory SQLite database from `node:sqlite`, with the real
 * schema from `migrations/`. The stores under test run their real SQL; only the transport is replaced.
 *
 * What it reproduces from D1:
 * - every call is asynchronous, so two requests can interleave between a read and the write that follows it
 *   (each call first yields to the event loop, otherwise the tests for concurrent requests would run in sequence);
 * - `batch()` is one transaction: all statements or none;
 * - `meta.changes` of a written statement; rows from `RETURNING`.
 *
 * Never imported by the site: `node:sqlite` does not exist on Cloudflare Workers.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { D1Database, D1PreparedStatement, D1Result } from "./d1";

type Value = string | number | null;

const migrationsDir = path.join(process.cwd(), "migrations");

/** The migration files in order, as wrangler applies them */
export const migrationSql = () =>
  readdirSync(migrationsDir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => readFileSync(path.join(migrationsDir, name), "utf8"));

const yieldToEventLoop = () => new Promise<void>((resolve) => setImmediate(resolve));

export interface SqliteD1 extends D1Database {
  /** direct access for assertions on the tables */
  raw: DatabaseSync;
  /** how many statements were sent since the last call (D1 counts each statement of a batch) */
  takeQueryCount(): number;
}

export function createSqliteD1(): SqliteD1 {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON");
  for (const sql of migrationSql()) raw.exec(sql);
  let queries = 0;

  function execute<T>(sql: string, values: Value[]): D1Result<T> {
    queries++;
    for (const value of values) {
      if (value !== null && typeof value !== "string" && typeof value !== "number") throw new TypeError(`sqlite-d1: unsupported bound value of type ${typeof value}`);
    }
    const statement = raw.prepare(sql);
    if (statement.columns().length === 0) {
      const { changes } = statement.run(...values);
      return { results: [], meta: { changes: Number(changes) } };
    }
    const results = statement.all(...values) as T[];
    // a statement with RETURNING writes too; a plain SELECT changes nothing
    const wrote = /^\s*(insert|update|delete)\b/i.test(sql);
    return { results, meta: { changes: wrote ? Number((raw.prepare("SELECT changes() AS n").get() as { n: number }).n) : 0 } };
  }

  interface Prepared extends D1PreparedStatement {
    sql: string;
    values: Value[];
  }

  const prepared = (sql: string, values: Value[] = []): Prepared => ({
    sql,
    values,
    bind: (...bound) => prepared(sql, bound),
    async first<T>() {
      await yieldToEventLoop();
      return execute<T>(sql, values).results[0] ?? null;
    },
    async all<T>() {
      await yieldToEventLoop();
      return execute<T>(sql, values);
    },
    async run() {
      await yieldToEventLoop();
      return execute(sql, values);
    },
  });

  return {
    raw,
    takeQueryCount() {
      const n = queries;
      queries = 0;
      return n;
    },
    prepare: (sql) => prepared(sql),
    async batch<T>(statements: D1PreparedStatement[]) {
      await yieldToEventLoop();
      raw.exec("BEGIN IMMEDIATE");
      try {
        const results = (statements as Prepared[]).map((s) => execute<T>(s.sql, s.values));
        raw.exec("COMMIT");
        return results;
      } catch (error) {
        raw.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
