import fs from "node:fs";
import path from "node:path";
import { createPGlite } from "@/server/db/pglite";
import { migrate } from "@/server/db/migrate";
import type { Database, Queryable } from "@/server/db/types";
import { ensurePropertySetup } from "@/server/bootstrap";
import type { Ctx, Role } from "@/server/services/context";

/**
 * Fresh in-memory PostgreSQL (PGlite) per test file, with the real migrations,
 * Row Level Security and constraints. Helpers run code AS a given user (RLS applies).
 */
export type Harness = {
  db: Database;
  propertyId: string;
  users: Record<Role | "outsider", string>;
  asUser<T>(who: Role | "outsider", fn: (ctx: Ctx) => Promise<T>): Promise<T>;
  asSystem<T>(fn: (ctx: Ctx) => Promise<T>): Promise<T>;
  raw<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
};

export async function createHarness(): Promise<Harness> {
  const db = await createPGlite();
  await migrate(db, { includeLocal: true, root: path.resolve(__dirname, "../..") });
  const propertyId = await db.transaction((tx) => ensurePropertySetup(tx));
  const users = {} as Record<Role | "outsider", string>;
  await db.transaction(async (tx) => {
    for (const role of ["owner", "manager", "staff", "outsider"] as const) {
      const id = (await tx.query<{ id: string }>(`insert into auth.users (email) values ($1) returning id`, [`${role}@test.local`]))[0].id;
      await tx.query(`insert into public.profiles (id, email, full_name) values ($1,$2,$3)`, [id, `${role}@test.local`, `Test ${role}`]);
      if (role !== "outsider") await tx.query(`insert into public.memberships (property_id, user_id, role) values ($1,$2,$3)`, [propertyId, id, role]);
      users[role] = id;
    }
  });
  return {
    db,
    propertyId,
    users,
    asUser: (who, fn) =>
      db.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: users[who], role: "authenticated" })]);
        await tx.query(`set local role authenticated`);
        return fn({ tx, actor: { kind: "user", userId: users[who] }, propertyId });
      }),
    asSystem: (fn) => db.transaction((tx) => fn({ tx, actor: { kind: "system", label: "test" }, propertyId })),
    raw: (fn) => db.transaction(fn),
  };
}

export const fixture = (name: string) => fs.readFileSync(path.resolve(__dirname, "../fixtures/ics", `${name}.ics`), "utf8");

/** Fixed "now" so date rules are deterministic: 1 Dec 2026, Colombo morning. */
export const NOW = new Date("2026-12-01T04:00:00Z");
