"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { asSystem, asUser } from "@/server/db";
import { authProvider, devSignIn, getAdminSession, signOut, supabaseServer, withMember, type AdminSession } from "@/server/auth/session";
import { AppError, type Ctx, type Role } from "@/server/services/context";
import { changeReservationDates, createBlock, createManualReservation, deleteBlock, transitionReservation, updateReservationFinancials } from "@/server/services/bookings";
import { deleteExpense, deletePayment, recordExpense, recordPayment } from "@/server/services/finance";
import { adjustInventory, assignHousekeeping, createHousekeepingTask, createMaintenance, updateHousekeepingProgress, updateMaintenance, upsertInventoryItem } from "@/server/services/housekeeping";
import { updateGuest } from "@/server/services/queries";
import { updateSettings } from "@/server/services/property";
import { addDiscountRule, addMember, addRateRule, changeMemberRole, deletePricingRule, markMessageSent, setPricingRuleActive, updateTemplate } from "@/server/services/admin-config";
import { approveDraftForSending, deliverPending } from "@/server/services/notifications";
import { applySync, createExportFeed, disconnectChannel, getConnection, revokeExportFeed, setConnectionUrl } from "@/server/channels/sync";
import { fetchCalendar, FeedError } from "@/server/channels/safe-fetch";
import { parseMoney, percentToBp } from "@/lib/booking/money";
import { RESERVATION_STATUSES, SOURCES, type BookingSource, type ReservationStatus } from "@/lib/booking/status";
import { devPassword, hashPassword } from "@/server/bootstrap";

// ── helpers ──────────────────────────────────────────────────────────────────
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => s(f, k) || null;
const int = (f: FormData, k: string, d = 0) => {
  const n = Number(s(f, k));
  return Number.isInteger(n) ? n : d;
};
function money(f: FormData, k: string, required = false): number | null {
  const v = s(f, k);
  if (!v) {
    if (required) throw new AppError("invalid", "Please enter an amount.");
    return null;
  }
  const m = parseMoney(v);
  if (m == null) throw new AppError("invalid", `"${v}" is not a valid amount — use digits, e.g. 45000 or 45,000.50.`);
  return m;
}
const safeBack = (f: FormData, fallback: string) => {
  const b = s(f, "back");
  return b.startsWith("/admin") && !b.startsWith("//") ? b : fallback;
};
const withParam = (path: string, key: string, msg: string) => {
  const [p, q = ""] = path.split("?");
  const sp = new URLSearchParams(q);
  sp.delete("notice");
  sp.delete("error");
  sp.set(key, msg);
  return `${p}?${sp.toString()}`;
};

async function session(): Promise<AdminSession> {
  const sess = await getAdminSession();
  if (!sess) redirect("/admin/login");
  return sess;
}

/** Runs a dashboard mutation as the signed-in member and redirects back with a message. */
async function perform(back: string | ((r: unknown) => string), ok: string | ((r: unknown) => string), fn: (ctx: Ctx, sess: AdminSession) => Promise<unknown>) {
  const sess = await session();
  let target: string;
  try {
    const result = await withMember(sess, (ctx) => fn(ctx, sess));
    target = withParam(typeof back === "function" ? back(result) : back, "notice", typeof ok === "function" ? ok(result) : ok);
  } catch (e) {
    const fallback = typeof back === "function" ? "/admin" : back;
    if (e instanceof AppError) target = withParam(fallback, "error", e.message);
    else {
      console.error("admin action failed", (e as Error).message);
      target = withParam(fallback, "error", "Something went wrong and nothing was changed. Please try again.");
    }
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/book");
  redirect(target);
}

// ── auth ─────────────────────────────────────────────────────────────────────
export type LoginState = { error?: string; info?: string };

export async function loginAction(_: LoginState, f: FormData): Promise<LoginState> {
  const email = s(f, "email");
  const password = s(f, "password");
  const next = s(f, "next");
  if (!email || !password) return { error: "Enter your email and password." };
  const provider = authProvider();
  if (provider === "dev") {
    if (!(await devSignIn(email, password))) return { error: "Incorrect email or password." };
  } else if (provider === "supabase") {
    const { error } = await (await supabaseServer()).auth.signInWithPassword({ email, password });
    if (error) return { error: "Incorrect email or password." };
  } else return { error: "Sign-in is not configured yet. See the README (Supabase environment variables)." };
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function forgotPasswordAction(_: LoginState, f: FormData): Promise<LoginState> {
  const email = s(f, "email");
  if (authProvider() !== "supabase") return { info: "Password reset emails are available once Supabase Auth is connected." };
  const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  await (await supabaseServer()).auth.resetPasswordForEmail(email, { redirectTo: `${origin}/admin/auth/confirm?next=/admin/set-password` });
  return { info: "If that email belongs to a team member, a reset link is on its way." };
}

export async function setPasswordAction(_: LoginState, f: FormData): Promise<LoginState> {
  const password = s(f, "password");
  if (password.length < 10) return { error: "Use at least 10 characters." };
  if (password !== s(f, "confirm")) return { error: "The passwords do not match." };
  if (authProvider() !== "supabase") return { error: "Not available in development mode." };
  const { error } = await (await supabaseServer()).auth.updateUser({ password });
  if (error) return { error: "Could not update the password. Request a new link and try again." };
  redirect("/admin?notice=Password%20saved");
}

export async function logoutAction() {
  await signOut();
  redirect("/admin/login");
}

// ── reservations ─────────────────────────────────────────────────────────────
export async function transitionAction(f: FormData) {
  const id = s(f, "id");
  const to = s(f, "to") as ReservationStatus;
  if (!RESERVATION_STATUSES.includes(to)) throw new Error("Invalid status");
  await perform(safeBack(f, `/admin/reservations/${id}`), (r) => {
    const w = (r as { warnings: string[] }).warnings;
    return `Status updated.${w.length ? ` Note: ${w.join(" ")}` : ""}`;
  }, (ctx) => transitionReservation(ctx, id, to, opt(f, "note")));
}

export async function changeDatesAction(f: FormData) {
  const id = s(f, "id");
  await perform(`/admin/reservations/${id}`, "Dates updated.", (ctx) => changeReservationDates(ctx, id, s(f, "checkIn"), s(f, "checkOut"), opt(f, "note")));
}

export async function manualReservationAction(f: FormData) {
  const source = s(f, "source") as BookingSource;
  await perform((r) => `/admin/reservations/${(r as { id: string }).id}`, (r) => `Reservation ${(r as { reference: string }).reference} added.`, async (ctx) => {
    if (!SOURCES.includes(source)) throw new AppError("invalid", "Choose where the booking came from.");
    const r = await createManualReservation(ctx, {
      source,
      status: s(f, "status") === "pending" ? "pending" : "confirmed",
      checkIn: s(f, "checkIn"),
      checkOut: s(f, "checkOut"),
      adults: Math.max(1, int(f, "adults", 1)),
      children: Math.max(0, int(f, "children", 0)),
      guest: s(f, "guestName") ? { fullName: s(f, "guestName"), email: opt(f, "guestEmail"), phone: opt(f, "guestPhone") } : null,
      totalMinor: money(f, "total"),
      commissionMinor: money(f, "commission"),
      internalNotes: opt(f, "notes"),
    });
    return r;
  });
}

export async function financialsAction(f: FormData) {
  const id = s(f, "id");
  await perform(`/admin/reservations/${id}`, "Booking value saved.", (ctx) =>
    updateReservationFinancials(ctx, id, { totalMinor: money(f, "total"), commissionMinor: money(f, "commission"), discountMinor: money(f, "discount"), internalNotes: opt(f, "notes") }),
  );
}

export async function paymentAction(f: FormData) {
  const id = s(f, "reservationId");
  await perform(safeBack(f, `/admin/reservations/${id}`), s(f, "kind") === "refund" ? "Refund recorded." : "Payment recorded.", (ctx) =>
    recordPayment(ctx, {
      reservationId: id,
      kind: s(f, "kind") === "refund" ? "refund" : "payment",
      amountMinor: money(f, "amount", true)!,
      method: s(f, "method"),
      receivedOn: s(f, "receivedOn"),
      reference: opt(f, "reference"),
      notes: opt(f, "notes"),
    }),
  );
}

export async function deletePaymentAction(f: FormData) {
  await perform(safeBack(f, "/admin/payments"), "Payment entry removed.", (ctx) => deletePayment(ctx, s(f, "id")));
}

export async function sendMessageAction(f: FormData) {
  const id = s(f, "id");
  const sess = await session();
  let target = safeBack(f, "/admin/reservations");
  try {
    await withMember(sess, (ctx) => approveDraftForSending(ctx, id, { subject: s(f, "subject"), body: s(f, "body") }));
    await asSystem((tx) => deliverPending(tx, sess.property.id));
    const st = (await asUser(sess.user.id, (tx) => tx.query<{ status: string; error: string | null }>(`select status, error from public.notifications where id = $1`, [id])))[0];
    target = withParam(target, st?.status === "sent" ? "notice" : "error", st?.status === "sent" ? "Message sent to the guest." : `Not sent: ${st?.error ?? "unknown"} — use "Open in email app" instead.`);
  } catch (e) {
    target = withParam(target, "error", e instanceof AppError ? e.message : "Could not send the message.");
  }
  revalidatePath("/admin", "layout");
  redirect(target);
}

export async function markSentAction(f: FormData) {
  await perform(safeBack(f, "/admin/reservations"), "Marked as sent.", (ctx) => markMessageSent(ctx, s(f, "id")));
}

// ── blocks ───────────────────────────────────────────────────────────────────
export async function blockAction(f: FormData) {
  await perform(safeBack(f, "/admin/calendar"), "Dates blocked.", (ctx) => createBlock(ctx, { startDate: s(f, "startDate"), endDate: s(f, "endDate"), reason: opt(f, "reason") }));
}
export async function unblockAction(f: FormData) {
  await perform(safeBack(f, "/admin/calendar"), "Block removed.", (ctx) => deleteBlock(ctx, s(f, "id")));
}

// ── guests ───────────────────────────────────────────────────────────────────
export async function guestAction(f: FormData) {
  const id = s(f, "id");
  await perform(`/admin/guests/${id}`, "Guest updated.", (ctx) =>
    updateGuest(ctx, id, { fullName: s(f, "fullName"), email: opt(f, "email"), phone: opt(f, "phone"), country: opt(f, "country"), notes: opt(f, "notes") }),
  );
}

// ── expenses ─────────────────────────────────────────────────────────────────
export async function expenseAction(f: FormData) {
  await perform(safeBack(f, "/admin/finance"), "Expense recorded.", (ctx) =>
    recordExpense(ctx, {
      category: s(f, "category"),
      amountMinor: money(f, "amount", true)!,
      incurredOn: s(f, "incurredOn"),
      description: s(f, "description"),
      vendor: opt(f, "vendor"),
      attachmentUrl: opt(f, "attachmentUrl"),
    }),
  );
}
export async function deleteExpenseAction(f: FormData) {
  await perform(safeBack(f, "/admin/finance"), "Expense removed.", (ctx) => deleteExpense(ctx, s(f, "id")));
}

// ── housekeeping / maintenance / inventory ───────────────────────────────────
export async function housekeepingCreateAction(f: FormData) {
  await perform("/admin/housekeeping", "Task created.", (ctx) =>
    createHousekeepingTask(ctx, {
      title: s(f, "title"),
      kind: s(f, "kind") || "other",
      dueDate: s(f, "dueDate"),
      priority: s(f, "priority") || "normal",
      assignedTo: opt(f, "assignedTo"),
      checklistItems: s(f, "checklist").split("\n").map((x) => x.trim()).filter(Boolean),
      notes: opt(f, "notes"),
    }),
  );
}
export async function housekeepingAssignAction(f: FormData) {
  await perform(safeBack(f, "/admin/housekeeping"), "Task assigned.", (ctx) => assignHousekeeping(ctx, s(f, "id"), opt(f, "assignedTo")));
}
export async function housekeepingProgressAction(f: FormData) {
  const idx = s(f, "index");
  const status = opt(f, "status") as "open" | "in_progress" | "done" | "cancelled" | null;
  await perform(safeBack(f, "/admin/housekeeping"), status === "done" ? "Task completed." : "Saved.", (ctx) =>
    updateHousekeepingProgress(ctx, s(f, "id"), { checklistIndex: idx ? Number(idx) : undefined, done: s(f, "done") === "1", status: status ?? undefined }),
  );
}
export async function maintenanceCreateAction(f: FormData) {
  await perform("/admin/maintenance", "Maintenance request logged.", (ctx) =>
    createMaintenance(ctx, {
      title: s(f, "title"),
      description: opt(f, "description"),
      reportedOn: s(f, "reportedOn"),
      dueDate: opt(f, "dueDate"),
      priority: (s(f, "priority") || "normal") as "low" | "normal" | "high" | "urgent",
      assignedTo: opt(f, "assignedTo"),
      estimatedCostMinor: money(f, "estimatedCost"),
    }),
  );
}
export async function maintenanceUpdateAction(f: FormData) {
  await perform(safeBack(f, "/admin/maintenance"), "Maintenance updated.", (ctx) =>
    updateMaintenance(ctx, s(f, "id"), {
      status: (opt(f, "status") ?? undefined) as "open" | "in_progress" | "done" | "cancelled" | undefined,
      actualCostMinor: f.has("actualCost") ? money(f, "actualCost") : undefined,
      completionNotes: opt(f, "completionNotes"),
      assignedTo: f.has("assignedTo") ? opt(f, "assignedTo") : undefined,
    }),
  );
}
export async function inventoryAction(f: FormData) {
  await perform("/admin/inventory", "Inventory saved.", (ctx) =>
    upsertInventoryItem(ctx, { id: opt(f, "id") ?? undefined, name: s(f, "name"), category: s(f, "category"), unitLabel: s(f, "unitLabel"), quantity: s(f, "quantity") || "0", reorderLevel: s(f, "reorderLevel") || "0", notes: opt(f, "notes") }),
  );
}
export async function inventoryAdjustAction(f: FormData) {
  await perform("/admin/inventory", "Quantity updated.", (ctx) => adjustInventory(ctx, s(f, "id"), Number(s(f, "delta")) || 0));
}

// ── settings & pricing ───────────────────────────────────────────────────────
export async function settingsAction(f: FormData) {
  await perform("/admin/settings", "Settings saved.", (ctx) => {
    const time = (k: string) => {
      const v = s(f, k);
      if (!v) return null;
      if (!/^\d{2}:\d{2}$/.test(v)) throw new AppError("invalid", "Times must look like 14:00.");
      return v;
    };
    const pct = (k: string) => {
      const v = s(f, k);
      if (!v) return 0;
      const bp = percentToBp(v);
      if (bp == null) throw new AppError("invalid", `"${v}" is not a valid percentage.`);
      return bp;
    };
    const wa = s(f, "whatsappNumber").replace(/[\s()+.-]/g, "");
    if (wa && !/^[1-9]\d{7,14}$/.test(wa)) throw new AppError("invalid", "WhatsApp number must be in international format, e.g. 94771234567.");
    const maxGuests = s(f, "maxGuests") ? int(f, "maxGuests") : null;
    return updateSettings(ctx, {
      checkInTime: time("checkInTime"),
      checkOutTime: time("checkOutTime"),
      minNights: Math.max(1, int(f, "minNights", 1)),
      maxNights: Math.max(1, int(f, "maxNights", 60)),
      maxGuests: maxGuests && maxGuests > 0 ? maxGuests : null,
      turnaroundDays: Math.max(0, int(f, "turnaroundDays", 0)),
      bookingWindowDays: Math.min(1095, Math.max(30, int(f, "bookingWindowDays", 540))),
      bookingEnabled: f.get("bookingEnabled") === "on",
      baseRateMinor: money(f, "baseRate"),
      weekendRateMinor: money(f, "weekendRate"),
      cleaningFeeMinor: money(f, "cleaningFee"),
      extraGuestThreshold: s(f, "extraGuestThreshold") ? int(f, "extraGuestThreshold") : null,
      extraGuestFeeMinor: money(f, "extraGuestFee"),
      serviceChargeBp: pct("serviceCharge"),
      taxBp: pct("tax"),
      depositBp: s(f, "deposit") ? pct("deposit") : null,
      whatsappNumber: wa || null,
      notificationEmail: opt(f, "notificationEmail"),
      syncStaleHours: Math.min(168, Math.max(1, int(f, "syncStaleHours", 12))),
      houseRules: opt(f, "houseRules"),
    });
  });
}

export async function rateRuleAction(f: FormData) {
  await perform("/admin/settings#pricing", "Seasonal rate added.", (ctx) =>
    addRateRule(ctx, {
      name: s(f, "name"),
      startDate: s(f, "startDate"),
      endDate: s(f, "endDate"),
      nightlyRateMinor: money(f, "nightlyRate", true)!,
      weekendRateMinor: money(f, "weekendRate"),
      minNights: s(f, "minNights") ? int(f, "minNights") : null,
      priority: int(f, "priority", 10),
    }),
  );
}
export async function discountRuleAction(f: FormData) {
  await perform("/admin/settings#pricing", "Discount added.", (ctx) => {
    const bp = percentToBp(s(f, "percent"));
    if (!bp) throw new AppError("invalid", "Enter a discount percentage.");
    return addDiscountRule(ctx, { name: s(f, "name"), minNights: Math.max(1, int(f, "minNights", 7)), discountBp: bp });
  });
}
export async function ruleToggleAction(f: FormData) {
  await perform("/admin/settings#pricing", "Rule updated.", (ctx) => setPricingRuleActive(ctx, s(f, "id"), s(f, "active") === "1"));
}
export async function ruleDeleteAction(f: FormData) {
  await perform("/admin/settings#pricing", "Rule deleted.", (ctx) => deletePricingRule(ctx, s(f, "id")));
}
export async function templateAction(f: FormData) {
  await perform("/admin/settings#templates", "Template saved.", (ctx) => updateTemplate(ctx, s(f, "id"), s(f, "subject"), s(f, "body")));
}

// ── channels ─────────────────────────────────────────────────────────────────
async function ownHosts() {
  const h = await headers();
  return [h.get("host") ?? "", process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : ""].filter(Boolean);
}

export async function channelUrlAction(f: FormData) {
  const hosts = await ownHosts();
  await perform("/admin/channels", "Calendar link saved. Run “Sync now” to import it.", (ctx) => setConnectionUrl(ctx, s(f, "id"), s(f, "url"), hosts));
}

/** Fetch outside the database transaction, then apply atomically. */
async function runSync(f: FormData, trigger: "manual" | "validation") {
  const sess = await session();
  const id = s(f, "id");
  let target = "/admin/channels";
  try {
    const conn = await withMember(sess, (ctx) => getConnection(ctx.tx, id, ctx.propertyId));
    if (!conn.icalUrl) throw new AppError("invalid", "Add the calendar link first.");
    let outcome: Parameters<typeof applySync>[3];
    try {
      outcome = { ok: true, ...(await fetchCalendar(conn.icalUrl, conn.channel, await ownHosts())) };
    } catch (e) {
      outcome = { ok: false, error: e instanceof FeedError ? e.message : "Could not fetch the calendar.", httpStatus: e instanceof FeedError ? e.httpStatus : undefined };
    }
    const r = await withMember(sess, (ctx) => applySync(ctx, id, trigger, outcome));
    if (!r.ok) target = withParam(target, "error", `${conn.label}: ${r.message}`);
    else if (trigger === "validation") {
      const v = r as { events: number; first: string | null; last: string | null };
      target = withParam(target, "notice", `${conn.label} link works — ${v.events} blocked period(s) found${v.first ? ` (${v.first} → ${v.last})` : ""}. Nothing was imported yet.`);
    } else {
      const v = r as { created: number; updated: number; cancelled: number; active: number; warning: string | null };
      target = withParam(target, "notice", `${conn.label} synced: ${v.created} new, ${v.updated} updated, ${v.cancelled} released · ${v.active} active block(s).${v.warning ? ` ${v.warning}` : ""}`);
    }
  } catch (e) {
    target = withParam(target, "error", e instanceof AppError ? e.message : "Sync failed unexpectedly.");
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/book");
  redirect(target);
}
export async function syncNowAction(f: FormData) {
  await runSync(f, "manual");
}
export async function testConnectionAction(f: FormData) {
  await runSync(f, "validation");
}
export async function disconnectAction(f: FormData) {
  await perform("/admin/channels", "Disconnected. Its blocked dates were released.", (ctx) => disconnectChannel(ctx, s(f, "id")));
}
export async function createFeedAction(f: FormData) {
  const sess = await session();
  let target = "/admin/channels";
  try {
    const { token } = await withMember(sess, (ctx) => createExportFeed(ctx, s(f, "label")));
    // Shown once: passed via a short-lived, httpOnly cookie (not in the URL or logs).
    (await cookies()).set("jvg_new_feed", token, { httpOnly: true, sameSite: "strict", path: "/admin/channels", maxAge: 120, secure: process.env.NODE_ENV === "production" });
    target = withParam(target, "notice", "Export feed created — copy the link below now; it will not be shown again.");
  } catch (e) {
    target = withParam(target, "error", e instanceof AppError ? e.message : "Could not create the feed.");
  }
  redirect(target);
}
export async function revokeFeedAction(f: FormData) {
  await perform("/admin/channels", "Feed revoked. Platforms using it will stop receiving updates.", (ctx) => revokeExportFeed(ctx, s(f, "id")));
}

// ── team ─────────────────────────────────────────────────────────────────────
export async function inviteAction(f: FormData) {
  const sess = await session();
  const email = s(f, "email").toLowerCase();
  const role = s(f, "role") as Role;
  let target = "/admin/team";
  try {
    if (sess.role !== "owner") throw new AppError("forbidden", "Only the owner can invite people.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new AppError("invalid", "Enter a valid email address.");
    if (!["owner", "manager", "staff"].includes(role)) throw new AppError("invalid", "Choose a role.");
    let userId: string;
    let note: string;
    if (authProvider() === "supabase") {
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new AppError("unavailable", "Invitations need SUPABASE_SERVICE_ROLE_KEY on the server.");
      const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
      const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${origin}/admin/auth/confirm?next=/admin/set-password` });
      if (error || !data.user) throw new AppError("invalid", `Invitation failed: ${error?.message ?? "unknown error"}`);
      userId = data.user.id;
      note = `Invitation emailed to ${email}.`;
    } else {
      // Development: create a local login with the dev password.
      userId = await asSystem(async (tx) => {
        const id =
          (await tx.query<{ id: string }>(`select id from auth.users where email = $1`, [email]))[0]?.id ??
          (await tx.query<{ id: string }>(`insert into auth.users (email) values ($1) returning id`, [email]))[0].id;
        await tx.query(`insert into dev_auth.credentials (user_id, password_hash) values ($1,$2) on conflict (user_id) do nothing`, [id, hashPassword(devPassword())]);
        return id;
      });
      note = `Development login created for ${email} (password: the dev password).`;
    }
    await asSystem((tx) => addMember({ tx, actor: { kind: "user", userId: sess.user.id }, propertyId: sess.property.id, role: "owner" }, userId, email, opt(f, "fullName"), role));
    target = withParam(target, "notice", note);
  } catch (e) {
    target = withParam(target, "error", e instanceof AppError ? e.message : "Could not invite this person.");
  }
  revalidatePath("/admin/team");
  redirect(target);
}

export async function memberRoleAction(f: FormData) {
  await perform("/admin/team", "Access updated.", (ctx) => changeMemberRole(ctx, s(f, "id"), s(f, "role") as Role | "deactivate"));
}

