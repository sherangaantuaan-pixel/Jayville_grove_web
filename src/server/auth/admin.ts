import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getAdminSession, withMember, type AdminSession } from "./session";
import type { Ctx, Role } from "../services/context";

/** One verified session lookup per request. */
export const currentSession = cache(getAdminSession);

/** Page guard: signed-in member with one of the roles, else redirect (staff → their tasks). */
export async function requireMember(roles: Role[] = ["owner", "manager", "staff"]): Promise<AdminSession> {
  const sess = await currentSession();
  if (!sess) redirect("/admin/login");
  if (!roles.includes(sess.role)) redirect(sess.role === "staff" ? "/admin/housekeeping" : "/admin?error=You%20do%20not%20have%20access%20to%20that%20page.");
  return sess;
}

export async function load<T>(roles: Role[], fn: (ctx: Ctx, sess: AdminSession) => Promise<T>) {
  const sess = await requireMember(roles);
  const data = await withMember(sess, (ctx) => fn(ctx, sess));
  return { sess, data };
}

export const NAV: { href: string; label: string; roles: Role[]; group: string }[] = [
  { href: "/admin", label: "Overview", roles: ["owner", "manager"], group: "Bookings" },
  { href: "/admin/reservations", label: "Reservations", roles: ["owner", "manager"], group: "Bookings" },
  { href: "/admin/calendar", label: "Availability Calendar", roles: ["owner", "manager"], group: "Bookings" },
  { href: "/admin/guests", label: "Guests", roles: ["owner", "manager"], group: "Bookings" },
  { href: "/admin/payments", label: "Payments", roles: ["owner", "manager"], group: "Money" },
  { href: "/admin/finance", label: "Revenue & Expenses", roles: ["owner", "manager"], group: "Money" },
  { href: "/admin/reports", label: "Reports", roles: ["owner", "manager"], group: "Money" },
  { href: "/admin/housekeeping", label: "Housekeeping", roles: ["owner", "manager", "staff"], group: "Operations" },
  { href: "/admin/maintenance", label: "Maintenance", roles: ["owner", "manager", "staff"], group: "Operations" },
  { href: "/admin/inventory", label: "Inventory", roles: ["owner", "manager", "staff"], group: "Operations" },
  { href: "/admin/channels", label: "Channel Integrations", roles: ["owner"], group: "Setup" },
  { href: "/admin/settings", label: "Property Settings", roles: ["owner"], group: "Setup" },
  { href: "/admin/team", label: "Staff & Access", roles: ["owner", "manager"], group: "Setup" },
];
