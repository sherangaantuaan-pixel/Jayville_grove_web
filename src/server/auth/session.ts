import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { asSystem, asUser } from "../db";
import type { Queryable } from "../db/types";
import { ensurePropertySetup, verifyPassword } from "../bootstrap";
import { getProperty, type Property } from "../services/property";
import type { Ctx, Role } from "../services/context";

/**
 * Authentication.
 *  • "supabase" — production: Supabase Auth (invitation-only, email + password).
 *  • "dev"      — local development only (seeded test logins). Impossible in production builds.
 */
export type AuthProvider = "supabase" | "dev" | "none";
export type SessionUser = { id: string; email: string };

export function authProvider(): AuthProvider {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return "supabase";
  if (process.env.NODE_ENV !== "production") return "dev";
  return "none";
}

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const c of list) store.set(c.name, c.value, c.options);
        } catch {
          /* called from a Server Component — the proxy refreshes the session instead */
        }
      },
    },
  });
}

// ── Development session (HMAC-signed cookie) ────────────────────────────────
const DEV_COOKIE = "jvg_dev_session";
const devSecret = () => {
  if (process.env.NODE_ENV === "production") throw new Error("Development login is disabled in production.");
  return process.env.DEV_SESSION_SECRET ?? "local-development-only-secret";
};
const sign = (payload: string) => crypto.createHmac("sha256", devSecret()).update(payload).digest("base64url");

async function devUser(): Promise<SessionUser | null> {
  const raw = (await cookies()).get(DEV_COOKIE)?.value;
  if (!raw) return null;
  const [payload, mac] = raw.split(".");
  if (!payload || !mac) return null;
  const expected = sign(payload);
  if (expected.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(mac))) return null;
  const [id, email, exp] = Buffer.from(payload, "base64url").toString("utf8").split("|");
  if (!id || Number(exp) < Date.now()) return null;
  return { id, email };
}

export async function devSignIn(email: string, password: string): Promise<boolean> {
  if (authProvider() !== "dev") return false;
  const rows = await asSystem((tx) =>
    tx.query<{ id: string; email: string; hash: string }>(
      `select u.id, u.email, c.password_hash as hash from auth.users u join dev_auth.credentials c on c.user_id = u.id where lower(u.email) = lower($1)`,
      [email.trim()],
    ),
  );
  const u = rows[0];
  if (!u || !verifyPassword(password, u.hash)) return false;
  const payload = Buffer.from(`${u.id}|${u.email}|${Date.now() + 12 * 3600_000}`).toString("base64url");
  (await cookies()).set(DEV_COOKIE, `${payload}.${sign(payload)}`, { httpOnly: true, sameSite: "lax", path: "/", secure: false, maxAge: 12 * 3600 });
  return true;
}

export async function signOut() {
  if (authProvider() === "supabase") await (await supabaseServer()).auth.signOut();
  (await cookies()).delete(DEV_COOKIE);
}

/** The verified signed-in user (Supabase verifies the JWT with its auth server). */
export async function getSessionUser(): Promise<SessionUser | null> {
  const p = authProvider();
  if (p === "dev") return devUser();
  if (p !== "supabase") return null;
  const { data, error } = await (await supabaseServer()).auth.getUser();
  if (error || !data.user?.email) return null;
  return { id: data.user.id, email: data.user.email };
}

/**
 * First-login provisioning for Supabase users: creates the profile row and — only for emails
 * listed in OWNER_EMAILS, and only while the property has no owner — the owner membership.
 * Everyone else must be invited by the owner. Privileges never come from user-editable metadata.
 */
async function provision(tx: Queryable, user: SessionUser) {
  await ensurePropertySetup(tx);
  await tx.query(`insert into public.profiles (id, email) values ($1, $2) on conflict (id) do update set email = excluded.email`, [user.id, user.email]);
  const owners = (process.env.OWNER_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (owners.includes(user.email.toLowerCase())) {
    const property = await getProperty(tx);
    const hasOwner = await tx.query(`select 1 from public.memberships where property_id = $1 and role = 'owner' and active`, [property.id]);
    if (!hasOwner.length) {
      await tx.query(`insert into public.memberships (property_id, user_id, role) values ($1,$2,'owner') on conflict (property_id, user_id) do nothing`, [property.id, user.id]);
    }
  }
}

export type AdminSession = { user: SessionUser; property: Property; role: Role; name: string | null };

export async function getAdminSession(): Promise<AdminSession | null> {
  const user = await getSessionUser();
  if (!user) return null;
  return asSystem(async (tx) => {
    if (authProvider() === "supabase") await provision(tx, user);
    const property = await getProperty(tx);
    const m = await tx.query<{ role: Role; name: string | null }>(
      `select m.role, p.full_name as name from public.memberships m join public.profiles p on p.id = m.user_id where m.property_id = $1 and m.user_id = $2 and m.active`,
      [property.id, user.id],
    );
    if (!m[0]) return null;
    return { user, property, role: m[0].role, name: m[0].name };
  });
}

/** Runs service code as the signed-in member (Row Level Security applies to every query). */
export async function withMember<T>(session: AdminSession, fn: (ctx: Ctx) => Promise<T>): Promise<T> {
  return asUser(session.user.id, (tx) => fn({ tx, actor: { kind: "user", userId: session.user.id }, propertyId: session.property.id, role: session.role }));
}
