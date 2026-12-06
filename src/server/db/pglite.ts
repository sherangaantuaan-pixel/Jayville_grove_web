import { PGlite, types } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import type { Database, Queryable } from "./types";

/** Keep DATE / TIMESTAMPTZ as strings (no timezone shifting) and int8 as numbers. */
const parsers = {
  [types.DATE]: (v: string) => v,
  [types.TIMESTAMPTZ]: (v: string) => v,
  [types.TIMESTAMP]: (v: string) => v,
  [types.INT8]: (v: string) => Number(v),
  [types.NUMERIC]: (v: string) => v,
};

export async function createPGlite(dataDir?: string): Promise<Database> {
  const pg = await PGlite.create({ dataDir, extensions: { btree_gist }, parsers });
  const run = async <T>(q: Pick<PGlite, "query" | "exec">, sql: string, params?: unknown[]): Promise<T[]> => {
    if (!params || params.length === 0) {
      const res = await q.exec(sql);
      return (res[res.length - 1]?.rows ?? []) as T[];
    }
    return (await q.query<T>(sql, params)).rows;
  };
  return {
    kind: "pglite",
    query: (sql, params) => run(pg, sql, params),
    transaction: (fn) =>
      pg.transaction(async (tx) => {
        const q: Queryable = { query: (sql, params) => run(tx as unknown as PGlite, sql, params) };
        return fn(q);
      }),
    close: () => pg.close(),
  };
}
