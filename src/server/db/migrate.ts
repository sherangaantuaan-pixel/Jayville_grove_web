import fs from "node:fs/promises";
import path from "node:path";
import type { Database } from "./types";

/** Ordered migration files. Local-only compatibility SQL runs first on PGlite. */
export async function migrationFiles(root = process.cwd(), includeLocal: boolean) {
  const dir = path.join(root, "supabase", "migrations");
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".sql")).sort().map((f) => ({ name: f, file: path.join(dir, f) }));
  if (!includeLocal) return files;
  const ldir = path.join(root, "supabase", "local");
  const local = (await fs.readdir(ldir)).filter((f) => f.endsWith(".sql")).sort().map((f) => ({ name: `local/${f}`, file: path.join(ldir, f) }));
  return [...local, ...files];
}

/** Applies pending migrations once, tracked in jvg_meta.migrations. Safe to call repeatedly. */
export async function migrate(db: Database, { root, includeLocal }: { root?: string; includeLocal: boolean }) {
  await db.query(`create schema if not exists jvg_meta`);
  await db.query(`create table if not exists jvg_meta.migrations (name text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await db.query<{ name: string }>(`select name from jvg_meta.migrations`)).map((r) => r.name));
  const applied: string[] = [];
  for (const m of await migrationFiles(root, includeLocal)) {
    if (done.has(m.name)) continue;
    const sql = await fs.readFile(m.file, "utf8");
    await db.transaction(async (tx) => {
      await tx.query(sql);
      await tx.query(`insert into jvg_meta.migrations (name) values ($1)`, [m.name]);
    });
    applied.push(m.name);
  }
  return applied;
}
