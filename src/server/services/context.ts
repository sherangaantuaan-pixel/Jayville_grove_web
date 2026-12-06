import type { Queryable } from "../db/types";

export type Role = "owner" | "manager" | "staff";
export type Actor = { kind: "user"; userId: string } | { kind: "system"; label: string };

/** Everything a service needs: the open transaction, who is acting, and for which property. */
export type Ctx = { tx: Queryable; actor: Actor; propertyId: string; role?: Role | null };

export type ErrorCode = "forbidden" | "not_found" | "conflict" | "invalid" | "rate_limited" | "unavailable";

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export async function roleOf(ctx: Ctx): Promise<Role | null> {
  if (ctx.actor.kind === "system") return "owner";
  if (ctx.role !== undefined) return ctx.role;
  const rows = await ctx.tx.query<{ role: Role }>(
    `select role from public.memberships where property_id = $1 and user_id = $2 and active`,
    [ctx.propertyId, ctx.actor.userId],
  );
  ctx.role = rows[0]?.role ?? null;
  return ctx.role;
}

/** Server-side authorization gate. Row Level Security enforces the same rules again in the database. */
export async function requireRole(ctx: Ctx, roles: Role[]): Promise<Role> {
  const role = await roleOf(ctx);
  if (!role || !roles.includes(role)) throw new AppError("forbidden", "You do not have permission to do this.");
  return role;
}

export function actorId(ctx: Ctx): string | null {
  return ctx.actor.kind === "user" ? ctx.actor.userId : null;
}

/** Append-only audit trail. Never include guest contact details or payment data in `details`. */
export async function audit(ctx: Ctx, action: string, entity: string, entityId: string | null, details: Record<string, unknown> = {}) {
  await ctx.tx.query(
    `insert into public.audit_logs (property_id, actor_id, actor_label, action, entity, entity_id, details) values ($1, $2, $3, $4, $5, $6, $7)`,
    [ctx.propertyId, actorId(ctx), ctx.actor.kind === "user" ? "user" : ctx.actor.label, action, entity, entityId, JSON.stringify(details)],
  );
}
