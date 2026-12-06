/**
 * Applies supabase/migrations/*.sql to the database in DATABASE_URL (Supabase),
 * tracking applied files in jvg_meta.migrations. Safe to run repeatedly.
 *   DATABASE_URL="postgres://…" npm run db:migrate
 * (You can also paste the SQL into the Supabase SQL editor, or use `supabase db push`.)
 */
import fs from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = postgres(url, { prepare: false, max: 1 });
const dir = path.resolve("supabase/migrations");
try {
  await sql`create schema if not exists jvg_meta`;
  await sql`create table if not exists jvg_meta.migrations (name text primary key, applied_at timestamptz not null default now())`;
  const done = new Set((await sql`select name from jvg_meta.migrations`).map((r) => r.name));
  for (const f of (await fs.readdir(dir)).filter((x) => x.endsWith(".sql")).sort()) {
    if (done.has(f)) continue;
    const text = await fs.readFile(path.join(dir, f), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(text);
      await tx`insert into jvg_meta.migrations (name) values (${f})`;
    });
    console.log("applied", f);
  }
  console.log("Migrations up to date.");
} finally {
  await sql.end();
}
