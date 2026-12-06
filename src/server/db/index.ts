import "server-only";
import path from "node:path";
import type { Database, Queryable } from "./types";
import { migrate } from "./migrate";

/**
 * Database access.
 *  • Production: DATABASE_URL → Supabase Postgres (migrations applied with `npm run db:migrate`).
 *  • Development: no DATABASE_URL → embedded PGlite in ./.data/pglite, migrated automatically.
 */
type Holder = { db?: Promise<Database> };
const g = globalThis as unknown as { __jvgDb?: Holder };
g.__jvgDb ??= {};

export function databaseConfigured() {
  return Boolean(process.env.DATABASE_URL) || process.env.NODE_ENV !== "production";
}

export function getDb(): Promise<Database> {
  if (!g.__jvgDb!.db) {
    g.__jvgDb!.db = (async () => {
      if (process.env.DATABASE_URL) {
        const { createPostgres } = await import("./postgres");
        return createPostgres(process.env.DATABASE_URL);
      }
      if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is not configured.");
      const { createPGlite } = await import("./pglite");
      const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite");
      // PGlite creates only the final folder, not its parents (e.g. a fresh checkout has no .data/).
      await (await import("node:fs/promises")).mkdir(path.dirname(dir), { recursive: true });
      const db = await createPGlite(dir);
      await migrate(db, { includeLocal: true });
      const { bootstrapDevelopment } = await import("../bootstrap");
      await bootstrapDevelopment(db);
      return db;
    })().catch((e) => {
      g.__jvgDb!.db = undefined;
      throw e;
    });
  }
  return g.__jvgDb!.db;
}

/** Runs fn inside a transaction AS the signed-in user, so Row Level Security policies apply. */
export async function asUser<T>(userId: string, fn: (tx: Queryable) => Promise<T>): Promise<T> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: userId, role: "authenticated" })]);
    await tx.query(`set local role authenticated`);
    return fn(tx);
  });
}

/** Privileged transaction for trusted server work (public booking intake, scheduled sync). */
export async function asSystem<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
  const db = await getDb();
  return db.transaction(fn);
}

export type { Queryable, Database } from "./types";
