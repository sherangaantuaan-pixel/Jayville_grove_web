import crypto from "node:crypto";
import type { Queryable } from "../db/types";
import { pgCode, withSavepoint } from "../db/types";
import { addDays, diffDays, isISODate, todayIn } from "@/lib/booking/dates";
import { computeQuote, effectiveMinNights, type Quote } from "@/lib/booking/pricing";
import { formatMoney } from "@/lib/booking/money";
import { BLOCKING_STATUSES, canTransition, STATUS_LABEL, type BookingSource, type ReservationStatus } from "@/lib/booking/status";
import { actorId, AppError, audit, requireRole, type Ctx } from "./context";
import { checkAvailability, describeConflicts, publicAvailability } from "./availability";
import { getPricingInputs, getProperty, getSettings, type Property } from "./property";
import { enforceRateLimit, hashKey } from "./ratelimit";
import { draftGuestMessage, queueOwnerNotification, type TemplateKey } from "./notifications";
import { syncAutoTasks, cancelAutoTasks } from "./housekeeping";

const REF_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L

export function generateReference(): string {
  const bytes = crypto.randomBytes(6);
  return `JVG-${Array.from(bytes, (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("")}`;
}
export const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
const isBlocking = (s: ReservationStatus) => BLOCKING_STATUSES.includes(s);

/** Locks the unit row so concurrent approvals/blocks for the same villa serialize. */
async function lockUnit(tx: Queryable, unitId: string) {
  await tx.query(`select id from public.units where id = $1 for update`, [unitId]);
}

function conflictFromConstraint(e: unknown): never {
  if (pgCode(e) === "23P01") {
    throw new AppError("conflict", "These dates were just taken by another confirmed reservation. Nothing was changed — please refresh and review.");
  }
  throw e;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Stay validation & quoting (shared by the public page and the server)
// ─────────────────────────────────────────────────────────────────────────────

export type StayQuery = { checkIn: string; checkOut: string; adults: number; children: number };

export async function evaluateStay(tx: Queryable, property: Property, q: StayQuery, now = new Date()) {
  const { settings, rules, raw } = await getPricingInputs(tx, property);
  const problems: string[] = [];
  const today = todayIn(property.timezone, now);
  if (!isISODate(q.checkIn) || !isISODate(q.checkOut)) problems.push("Please choose valid dates.");
  else {
    if (q.checkIn < today) problems.push("Check-in cannot be in the past.");
    if (q.checkOut <= q.checkIn) problems.push("Check-out must be after check-in.");
    if (diffDays(today, q.checkIn) > raw.bookingWindowDays) problems.push(`We accept requests up to ${raw.bookingWindowDays} days ahead.`);
    const nights = diffDays(q.checkIn, q.checkOut);
    const minN = effectiveMinNights(q.checkIn, q.checkOut, settings, rules);
    if (nights > 0 && nights < minN) problems.push(`A minimum stay of ${minN} night${minN === 1 ? "" : "s"} applies to these dates.`);
    if (nights > raw.maxNights) problems.push(`Stays longer than ${raw.maxNights} nights are arranged directly — please send an inquiry.`);
  }
  const guests = q.adults + q.children;
  if (!Number.isInteger(q.adults) || q.adults < 1) problems.push("At least one adult is required.");
  if (!Number.isInteger(q.children) || q.children < 0) problems.push("Please enter a valid number of children.");
  const maxGuests = raw.maxGuests;
  if (maxGuests && guests > maxGuests) problems.push(`The villa welcomes up to ${maxGuests} guests.`);
  if (!raw.bookingEnabled) problems.push("Online booking requests are paused. Please send an inquiry instead.");

  if (problems.length) return { ok: false as const, problems, quote: null, available: false, conflicts: [] };

  const avail = await checkAvailability(tx, { unitId: property.unitId, checkIn: q.checkIn, checkOut: q.checkOut, turnaroundDays: raw.turnaroundDays });
  const quote: Quote = computeQuote({ checkIn: q.checkIn, checkOut: q.checkOut, guests, settings, rules });
  if (quote.status === "invalid") return { ok: false as const, problems: [quote.reason], quote: null, available: avail.available, conflicts: [] };
  return { ok: true as const, problems: [], quote, available: avail.available, conflicts: avail.conflicts };
}

export async function publicCalendar(tx: Queryable, property: Property, months = 18, now = new Date()) {
  const s = await getSettings(tx, property.id);
  const from = todayIn(property.timezone, now);
  const to = addDays(from, Math.min(months * 31, s.bookingWindowDays + 60));
  const avail = await publicAvailability(tx, { propertyId: property.id, unitId: property.unitId, from, to, staleHours: s.syncStaleHours, turnaroundDays: s.turnaroundDays });
  return {
    today: from,
    lastBookable: addDays(from, s.bookingWindowDays),
    minNights: s.minNights,
    maxNights: s.maxNights,
    maxGuests: s.maxGuests,
    bookingEnabled: s.bookingEnabled,
    pricingConfigured: s.baseRateMinor != null,
    checkInTime: s.checkInTime,
    checkOutTime: s.checkOutTime,
    ...avail,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Public booking request intake ("Request to Book")
// ─────────────────────────────────────────────────────────────────────────────

export type BookingRequestInput = StayQuery & {
  fullName: string;
  email: string;
  phone: string;
  country?: string | null;
  arrivalTime?: string | null;
  specialRequests?: string | null;
  message?: string | null;
};

export type BookingRequestResult =
  | { kind: "created"; reference: string; token: string; quote: Quote }
  | { kind: "duplicate"; reference: string };

export async function submitBookingRequest(
  tx: Queryable,
  input: BookingRequestInput,
  meta: { clientKey: string; now?: Date },
): Promise<BookingRequestResult> {
  const property = await getProperty(tx);
  await enforceRateLimit(tx, `booking:ip:${hashKey(meta.clientKey)}`, 5, 3600);
  await enforceRateLimit(tx, `booking:email:${hashKey(input.email.toLowerCase())}`, 4, 86400);

  const evalResult = await evaluateStay(tx, property, input, meta.now);
  if (!evalResult.ok) throw new AppError("invalid", evalResult.problems.join(" "), evalResult.problems);

  // Duplicate submission (double click, resubmitted form): return the existing request.
  const fingerprint = sha256(`${property.id}|${input.email.trim().toLowerCase()}|${input.checkIn}|${input.checkOut}`);
  const dup = await tx.query<{ reference: string }>(
    `select reference from public.reservations where request_fingerprint = $1 and status in ('pending','awaiting_payment','confirmed') and created_at > now() - interval '7 days' limit 1`,
    [fingerprint],
  );
  if (dup[0]) return { kind: "duplicate", reference: dup[0].reference };

  // Lock and re-check: availability is evaluated again inside the same transaction.
  await lockUnit(tx, property.unitId);
  const s = await getSettings(tx, property.id);
  const avail = await checkAvailability(tx, { unitId: property.unitId, checkIn: input.checkIn, checkOut: input.checkOut, turnaroundDays: s.turnaroundDays });
  if (!avail.available) throw new AppError("unavailable", "Sorry — those dates are no longer available. Please choose different dates.");

  const email = input.email.trim().toLowerCase();
  const contact = { fullName: input.fullName.trim(), email, phone: input.phone.trim(), country: input.country?.trim() || null };
  // Link to an existing guest by email without changing their stored profile; otherwise create one.
  const existing = await tx.query<{ id: string }>(`select id from public.guests where property_id = $1 and lower(email) = $2`, [property.id, email]);
  const guestId =
    existing[0]?.id ??
    (
      await tx.query<{ id: string }>(
        `insert into public.guests (property_id, full_name, email, phone, country) values ($1, $2, $3, $4, $5) returning id`,
        [property.id, contact.fullName, email, contact.phone, contact.country],
      )
    )[0].id;

  const quote = evalResult.quote!;
  const token = crypto.randomBytes(24).toString("base64url");
  let reference = "";
  let reservationId = "";
  for (let attempt = 0; attempt < 5 && !reservationId; attempt++) {
    reference = generateReference();
    try {
      const rows = await withSavepoint(tx, () => tx.query<{ id: string }>(
        `insert into public.reservations (property_id, unit_id, reference, access_token_hash, guest_id, contact, source, status, check_in, check_out,
            adults, children, arrival_time, special_requests, message, currency, quoted_total_minor, price_breakdown, request_fingerprint)
         values ($1,$2,$3,$4,$5,$6,'direct','pending',$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning id`,
        [
          property.id, property.unitId, reference, sha256(token), guestId, JSON.stringify(contact), input.checkIn, input.checkOut,
          input.adults, input.children, input.arrivalTime?.trim() || null, input.specialRequests?.trim() || null, input.message?.trim() || null,
          property.currency, quote.status === "priced" ? quote.totalMinor : null, JSON.stringify(quote), fingerprint,
        ],
      ));
      reservationId = rows[0].id;
    } catch (e) {
      if (pgCode(e) !== "23505") throw e; // reference collision → retry
    }
  }
  if (!reservationId) throw new Error("Could not allocate a booking reference.");

  await tx.query(
    `insert into public.reservation_status_history (reservation_id, property_id, from_status, to_status, note) values ($1, $2, null, 'pending', 'Request submitted on the website')`,
    [reservationId, property.id],
  );
  const est = quote.status === "priced" ? formatMoney(quote.totalMinor, quote.currency) : "Quotation required";
  await queueOwnerNotification(tx, {
    propertyId: property.id,
    kind: "booking_request",
    reservationId,
    dedupeKey: `owner:request:${reservationId}`,
    subject: `New booking request ${reference} · ${input.checkIn} → ${input.checkOut}`,
    body: [
      `A new booking request is waiting for your review.`,
      ``,
      `Reference: ${reference}`,
      `Dates: ${input.checkIn} → ${input.checkOut} (${diffDays(input.checkIn, input.checkOut)} nights)`,
      `Guests: ${input.adults} adult(s), ${input.children} child(ren)`,
      `Name: ${contact.fullName}`,
      `Email: ${email}`,
      `Phone: ${contact.phone}`,
      `Estimate shown to guest: ${est}`,
      ``,
      `Review and approve it in your dashboard: /admin/reservations/${reservationId}`,
    ].join("\n"),
  });
  await audit({ tx, actor: { kind: "system", label: "guest-website" }, propertyId: property.id }, "reservation.request", "reservation", reservationId, {
    reference,
    nights: diffDays(input.checkIn, input.checkOut),
  });
  return { kind: "created", reference, token, quote };
}

/** What a guest may see about their own request (reference + secret token required). */
export async function getRequestForGuest(tx: Queryable, reference: string, token: string) {
  if (!/^JVG-[A-Z0-9]{6}$/.test(reference) || !token || token.length > 100) return null;
  const rows = await tx.query<{
    reference: string; status: ReservationStatus; checkIn: string; checkOut: string; adults: number; children: number;
    quotedTotal: number | null; currency: string; firstName: string | null; createdAt: string; tokenHash: string;
  }>(
    `select reference, status, check_in as "checkIn", check_out as "checkOut", adults, children, quoted_total_minor as "quotedTotal",
            currency, split_part(contact->>'fullName', ' ', 1) as "firstName", created_at as "createdAt", access_token_hash as "tokenHash"
       from public.reservations where reference = $1`,
    [reference],
  );
  const r = rows[0];
  if (!r || !r.tokenHash) return null;
  const a = Buffer.from(r.tokenHash, "hex");
  const b = Buffer.from(sha256(token), "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const { tokenHash: _omit, ...safe } = r;
  void _omit;
  return safe;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Owner/manager workflows
// ─────────────────────────────────────────────────────────────────────────────

type ReservationRow = {
  id: string; unitId: string; reference: string; status: ReservationStatus; checkIn: string; checkOut: string; source: BookingSource;
};

async function loadForUpdate(ctx: Ctx, id: string): Promise<ReservationRow> {
  const rows = await ctx.tx.query<ReservationRow>(
    `select id, unit_id as "unitId", reference, status, check_in as "checkIn", check_out as "checkOut", source
       from public.reservations where id = $1 and property_id = $2 for update`,
    [id, ctx.propertyId],
  );
  if (!rows[0]) throw new AppError("not_found", "Reservation not found.");
  return rows[0];
}

const DRAFT_FOR: Partial<Record<ReservationStatus, TemplateKey>> = {
  confirmed: "booking_approved",
  awaiting_payment: "payment_instructions",
  rejected: "booking_declined",
};

export async function transitionReservation(ctx: Ctx, id: string, to: ReservationStatus, note?: string | null) {
  await requireRole(ctx, ["owner", "manager"]);
  const r = await loadForUpdate(ctx, id);
  if (r.status === to) return { status: to, warnings: [] as string[] };
  if (!canTransition(r.status, to)) {
    throw new AppError("invalid", `A reservation that is "${STATUS_LABEL[r.status]}" cannot become "${STATUS_LABEL[to]}".`);
  }
  const warnings: string[] = [];
  if (isBlocking(to) && !isBlocking(r.status)) {
    // Re-check current availability under a lock before the dates are committed.
    await lockUnit(ctx.tx, r.unitId);
    const s = await getSettings(ctx.tx, ctx.propertyId);
    const avail = await checkAvailability(ctx.tx, { unitId: r.unitId, checkIn: r.checkIn, checkOut: r.checkOut, excludeReservationId: r.id, turnaroundDays: s.turnaroundDays });
    if (!avail.available) throw new AppError("conflict", `Cannot approve ${r.reference}. ${describeConflicts(avail.conflicts)}`, avail.conflicts);
    const health = await ctx.tx.query<{ label: string; status: string; stale: boolean }>(
      `select label, status, (status = 'active' and (last_success_at is null or last_success_at < now() - make_interval(hours => $2))) as stale
         from public.channel_connections where property_id = $1 and channel in ('airbnb','booking_com') and status <> 'disabled'`,
      [ctx.propertyId, s.syncStaleHours],
    );
    for (const h of health) {
      if (h.status !== "active") warnings.push(`${h.label} calendar is not connected — check that platform manually for these dates.`);
      else if (h.stale) warnings.push(`${h.label} calendar has not synced recently — its latest bookings may be missing.`);
    }
  }
  try {
    await ctx.tx.query(
      `update public.reservations set status = $3, updated_at = now(), status_reason = coalesce($4, status_reason),
              approved_by = case when $3 in ('awaiting_payment','confirmed') and approved_by is null then $5 else approved_by end,
              approved_at = case when $3 in ('awaiting_payment','confirmed') and approved_at is null then now() else approved_at end,
              cancelled_at = case when $3 in ('cancelled','rejected') then now() else cancelled_at end
        where id = $1 and property_id = $2`,
      [id, ctx.propertyId, to, note?.trim() || null, actorId(ctx)],
    );
  } catch (e) {
    conflictFromConstraint(e);
  }
  await ctx.tx.query(
    `insert into public.reservation_status_history (reservation_id, property_id, from_status, to_status, changed_by, note) values ($1,$2,$3,$4,$5,$6)`,
    [id, ctx.propertyId, r.status, to, actorId(ctx), [note?.trim(), ...warnings].filter(Boolean).join(" · ") || null],
  );
  if (isBlocking(to)) await syncAutoTasks(ctx, id);
  if (to === "cancelled" || to === "rejected") await cancelAutoTasks(ctx, id);
  const draft = DRAFT_FOR[to];
  if (draft) await draftGuestMessage(ctx, id, draft);
  await audit(ctx, `reservation.${to}`, "reservation", id, { from: r.status, reference: r.reference });
  return { status: to, warnings };
}

export async function changeReservationDates(ctx: Ctx, id: string, checkIn: string, checkOut: string, note?: string | null) {
  await requireRole(ctx, ["owner", "manager"]);
  if (!isISODate(checkIn) || !isISODate(checkOut) || checkOut <= checkIn) throw new AppError("invalid", "Check-out must be after check-in.");
  const r = await loadForUpdate(ctx, id);
  if (["cancelled", "rejected", "checked_out"].includes(r.status)) throw new AppError("invalid", "Dates can no longer be changed for this reservation.");
  if (isBlocking(r.status)) {
    await lockUnit(ctx.tx, r.unitId);
    const s = await getSettings(ctx.tx, ctx.propertyId);
    const avail = await checkAvailability(ctx.tx, { unitId: r.unitId, checkIn, checkOut, excludeReservationId: r.id, turnaroundDays: s.turnaroundDays });
    if (!avail.available) throw new AppError("conflict", `Cannot move ${r.reference}. ${describeConflicts(avail.conflicts)}`, avail.conflicts);
  }
  try {
    await ctx.tx.query(`update public.reservations set check_in = $3, check_out = $4, updated_at = now() where id = $1 and property_id = $2`, [id, ctx.propertyId, checkIn, checkOut]);
  } catch (e) {
    conflictFromConstraint(e);
  }
  await ctx.tx.query(
    `insert into public.reservation_status_history (reservation_id, property_id, from_status, to_status, changed_by, note) values ($1,$2,$3,$3,$4,$5)`,
    [id, ctx.propertyId, r.status, actorId(ctx), `Dates changed from ${r.checkIn}→${r.checkOut} to ${checkIn}→${checkOut}${note ? ` · ${note}` : ""}`],
  );
  if (isBlocking(r.status)) await syncAutoTasks(ctx, id);
  await audit(ctx, "reservation.dates_changed", "reservation", id, { from: [r.checkIn, r.checkOut], to: [checkIn, checkOut] });
}

export type ManualReservationInput = {
  source: BookingSource;
  status: "pending" | "confirmed";
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  guest?: { fullName: string; email?: string | null; phone?: string | null } | null;
  totalMinor?: number | null;
  commissionMinor?: number | null;
  internalNotes?: string | null;
};

export async function createManualReservation(ctx: Ctx, input: ManualReservationInput) {
  await requireRole(ctx, ["owner", "manager"]);
  const property = await getProperty(ctx.tx);
  if (!isISODate(input.checkIn) || !isISODate(input.checkOut) || input.checkOut <= input.checkIn) throw new AppError("invalid", "Check-out must be after check-in.");
  if (input.status === "confirmed") {
    await lockUnit(ctx.tx, property.unitId);
    const s = await getSettings(ctx.tx, ctx.propertyId);
    const avail = await checkAvailability(ctx.tx, { unitId: property.unitId, checkIn: input.checkIn, checkOut: input.checkOut, turnaroundDays: s.turnaroundDays });
    // An OTA booking entered manually will usually overlap its own imported calendar event — that is expected.
    const real = avail.conflicts.filter((c) => !(c.kind === "external" && c.source === input.source));
    if (real.length) throw new AppError("conflict", `Cannot add this reservation. ${describeConflicts(real)}`, real);
  }
  let guestId: string | null = null;
  if (input.guest?.fullName?.trim()) {
    const email = input.guest.email?.trim().toLowerCase() || null;
    const found = email ? await ctx.tx.query<{ id: string }>(`select id from public.guests where property_id = $1 and lower(email) = $2`, [ctx.propertyId, email]) : [];
    guestId =
      found[0]?.id ??
      (
        await ctx.tx.query<{ id: string }>(`insert into public.guests (property_id, full_name, email, phone) values ($1,$2,$3,$4) returning id`, [
          ctx.propertyId, input.guest.fullName.trim(), email, input.guest.phone?.trim() || null,
        ])
      )[0].id;
  }
  let id = "";
  let reference = "";
  for (let attempt = 0; attempt < 5 && !id; attempt++) {
    reference = generateReference();
    try {
      const rows = await withSavepoint(ctx.tx, () => ctx.tx.query<{ id: string }>(
        `insert into public.reservations (property_id, unit_id, reference, guest_id, source, status, check_in, check_out, adults, children, currency,
            total_minor, commission_minor, internal_notes, created_by, approved_by, approved_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, case when $6 = 'confirmed' then $15::uuid end, case when $6 = 'confirmed' then now() end)
         returning id`,
        [
          ctx.propertyId, property.unitId, reference, guestId, input.source, input.status, input.checkIn, input.checkOut, input.adults, input.children,
          property.currency, input.totalMinor ?? null, input.commissionMinor ?? null, input.internalNotes?.trim() || null, actorId(ctx),
        ],
      ));
      id = rows[0].id;
    } catch (e) {
      if (pgCode(e) === "23505") continue;
      conflictFromConstraint(e);
    }
  }
  await ctx.tx.query(
    `insert into public.reservation_status_history (reservation_id, property_id, from_status, to_status, changed_by, note) values ($1,$2,null,$3,$4,'Added manually by staff')`,
    [id, ctx.propertyId, input.status, actorId(ctx)],
  );
  if (input.status === "confirmed") await syncAutoTasks(ctx, id);
  await audit(ctx, "reservation.manual_create", "reservation", id, { reference, source: input.source, status: input.status });
  return { id, reference };
}

export async function updateReservationFinancials(
  ctx: Ctx,
  id: string,
  patch: { totalMinor?: number | null; commissionMinor?: number | null; discountMinor?: number | null; internalNotes?: string | null },
) {
  await requireRole(ctx, ["owner", "manager"]);
  await loadForUpdate(ctx, id);
  await ctx.tx.query(
    `update public.reservations set total_minor = $3, commission_minor = $4, discount_minor = $5, internal_notes = $6, updated_at = now()
      where id = $1 and property_id = $2`,
    [id, ctx.propertyId, patch.totalMinor ?? null, patch.commissionMinor ?? null, patch.discountMinor ?? null, patch.internalNotes?.trim() || null],
  );
  await audit(ctx, "reservation.update", "reservation", id, { fields: Object.keys(patch) });
}

// ── Manual date blocks ───────────────────────────────────────────────────────
export async function createBlock(ctx: Ctx, input: { startDate: string; endDate: string; reason?: string | null }) {
  await requireRole(ctx, ["owner", "manager"]);
  if (!isISODate(input.startDate) || !isISODate(input.endDate) || input.endDate <= input.startDate) throw new AppError("invalid", "The end date must be after the start date.");
  const property = await getProperty(ctx.tx);
  await lockUnit(ctx.tx, property.unitId);
  const avail = await checkAvailability(ctx.tx, { unitId: property.unitId, checkIn: input.startDate, checkOut: input.endDate });
  const reservations = avail.conflicts.filter((c) => c.kind === "reservation");
  if (reservations.length) throw new AppError("conflict", `These dates include a confirmed stay. ${describeConflicts(reservations)} Cancel or move it first.`, reservations);
  const rows = await ctx.tx.query<{ id: string }>(
    `insert into public.availability_blocks (property_id, unit_id, start_date, end_date, reason, created_by) values ($1,$2,$3,$4,$5,$6) returning id`,
    [ctx.propertyId, property.unitId, input.startDate, input.endDate, input.reason?.trim() || null, actorId(ctx)],
  );
  await audit(ctx, "block.create", "availability_block", rows[0].id, { start: input.startDate, end: input.endDate });
  return rows[0].id;
}

export async function deleteBlock(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner", "manager"]);
  const rows = await ctx.tx.query<{ id: string }>(`delete from public.availability_blocks where id = $1 and property_id = $2 returning id`, [id, ctx.propertyId]);
  if (!rows[0]) throw new AppError("not_found", "Block not found.");
  await audit(ctx, "block.delete", "availability_block", id);
}
