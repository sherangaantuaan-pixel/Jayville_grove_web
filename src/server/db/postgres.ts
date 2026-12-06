import postgres from "postgres";
import type { Database, Queryable } from "./types";

/**
 * Production driver (Supabase Postgres). Use the transaction pooler URL (port 6543) on serverless;
 * prepared statements are disabled for pooler compatibility.
 */
export function createPostgres(url: string): Database {
  const sql = postgres(url, {
    prepare: false,
    max: Number(process.env.DATABASE_POOL_MAX ?? 3),
    idle_timeout: 20,
    connect_timeout: 10,
    types: {
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      timestamptz: { to: 1184, from: [1184, 1114], serialize: (x: string) => x, parse: (x: string) => x },
      bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  });
  type U = (q: string, p?: unknown[]) => Promise<unknown>;
  const run = async <T>(u: U, q: string, params?: unknown[]) => (await u(q, params && params.length ? params : undefined)) as T[];
  return {
    kind: "postgres",
    query: (q, params) => run((a, b) => sql.unsafe(a, b as never[]), q, params),
    transaction: <T>(fn: (tx: Queryable) => Promise<T>) =>
      sql.begin(async (tx) => fn({ query: (q, params) => run((a, b) => tx.unsafe(a, b as never[]), q, params) })) as Promise<T>,
    close: () => sql.end({ timeout: 5 }),
  };
}
