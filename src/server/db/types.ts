export type Row = Record<string, unknown>;

export interface Queryable {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Database extends Queryable {
  readonly kind: "pglite" | "postgres";
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Postgres error helper (both drivers expose `code`). */
export function pgCode(e: unknown): string | undefined {
  return typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : undefined;
}

/** Runs fn inside a SAVEPOINT so a failed statement (e.g. a unique collision) can be retried in the same transaction. */
export async function withSavepoint<T>(tx: Queryable, fn: () => Promise<T>): Promise<T> {
  const name = `sp_${Math.random().toString(36).slice(2, 10)}`;
  await tx.query(`savepoint ${name}`);
  try {
    const out = await fn();
    await tx.query(`release savepoint ${name}`);
    return out;
  } catch (e) {
    await tx.query(`rollback to savepoint ${name}`);
    throw e;
  }
}
