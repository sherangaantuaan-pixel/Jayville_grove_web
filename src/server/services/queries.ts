import type { BookingSource, ReservationStatus } from "@/lib/booking/status";
import { AppError, audit, requireRole, type Ctx } from "./context";
import { reservationBalance } from "./finance";

export type ReservationListItem = {
  id: string;
  reference: string;
  status: ReservationStatus;
  source: BookingSource;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  guest: string | null;
  valueMinor: number | null;
  paidMinor: number;
  currency: string;
  createdAt: string;
};

export type ReservationFilters = {
  status?: string;
  source?: string;
  from?: string;
  to?: string;
  q?: string;
  payment?: "unpaid" | "partial" | "paid";
  view?: "upcoming" | "arrivals" | "departures" | "past" | "all";
};

export async function listReservations(ctx: Ctx, f: ReservationFilters, today: string) {
  await requireRole(ctx, ["owner", "manager"]);
  const where: string[] = ["r.property_id = $1"];
  const params: unknown[] = [ctx.propertyId];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replace("?", `$${params.length}`));
  };
  if (f.status && f.status !== "all") add("r.status = ?", f.status);
  if (f.source && f.source !== "all") add("r.source = ?", f.source);
  if (f.from) add("r.check_out > ?::date", f.from);
  if (f.to) add("r.check_in < ?::date", f.to);
  if (f.q?.trim()) {
    params.push(`%${f.q.trim().toLowerCase()}%`);
    const p = `$${params.length}`;
    where.push(`(lower(r.reference) like ${p} or lower(coalesce(g.full_name, r.contact->>'fullName', '')) like ${p} or lower(coalesce(g.email, r.contact->>'email', '')) like ${p})`);
  }
  if (f.view === "upcoming") add("r.check_out >= ?::date and r.status not in ('cancelled','rejected')", today);
  if (f.view === "arrivals") add("r.check_in >= ?::date and r.status in ('awaiting_payment','confirmed')", today);
  if (f.view === "departures") add("r.check_out >= ?::date and r.status in ('confirmed','checked_in')", today);
  if (f.view === "past") add("r.check_out < ?::date", today);
  const order = f.view === "past" ? "r.check_in desc" : f.view === "departures" ? "r.check_out asc" : "r.check_in asc";
  const rows = await ctx.tx.query<ReservationListItem>(
    `select r.id, r.reference, r.status, r.source, r.check_in as "checkIn", r.check_out as "checkOut", (r.check_out - r.check_in) as nights,
            r.adults, r.children, coalesce(g.full_name, r.contact->>'fullName') as guest,
            coalesce(r.total_minor, r.quoted_total_minor) as "valueMinor", r.currency, r.created_at as "createdAt",
            coalesce((select sum(case when p.kind = 'payment' then p.amount_minor else -p.amount_minor end) from public.payments p where p.reservation_id = r.id), 0) as "paidMinor"
       from public.reservations r left join public.guests g on g.id = r.guest_id
      where ${where.join(" and ")}
      order by ${order} limit 300`,
    params,
  );
  return rows
    .map((r) => ({ ...r, paidMinor: Number(r.paidMinor) }))
    .filter((r) => {
      if (!f.payment) return true;
      if (r.valueMinor == null) return f.payment === "unpaid";
      if (f.payment === "paid") return r.paidMinor >= r.valueMinor;
      if (f.payment === "partial") return r.paidMinor > 0 && r.paidMinor < r.valueMinor;
      return r.paidMinor <= 0;
    });
}

export async function getReservationDetail(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner", "manager"]);
  const rows = await ctx.tx.query<{
    id: string; reference: string; status: ReservationStatus; source: BookingSource; checkIn: string; checkOut: string; nights: number;
    adults: number; children: number; arrivalTime: string | null; specialRequests: string | null; message: string | null; internalNotes: string | null;
    currency: string; quotedTotalMinor: number | null; totalMinor: number | null; commissionMinor: number | null; discountMinor: number | null;
    priceBreakdown: unknown; contact: { fullName?: string; email?: string; phone?: string; country?: string } | null; guestId: string | null;
    guestName: string | null; guestEmail: string | null; guestPhone: string | null; approvedAt: string | null; approverName: string | null;
    createdAt: string; statusReason: string | null;
  }>(
    `select r.id, r.reference, r.status, r.source, r.check_in as "checkIn", r.check_out as "checkOut", (r.check_out - r.check_in) as nights,
            r.adults, r.children, r.arrival_time as "arrivalTime", r.special_requests as "specialRequests", r.message, r.internal_notes as "internalNotes",
            r.currency, r.quoted_total_minor as "quotedTotalMinor", r.total_minor as "totalMinor", r.commission_minor as "commissionMinor",
            r.discount_minor as "discountMinor", r.price_breakdown as "priceBreakdown", r.contact, r.guest_id as "guestId",
            g.full_name as "guestName", g.email as "guestEmail", g.phone as "guestPhone", r.approved_at as "approvedAt",
            coalesce(ap.full_name, ap.email) as "approverName", r.created_at as "createdAt", r.status_reason as "statusReason"
       from public.reservations r
       left join public.guests g on g.id = r.guest_id
       left join public.profiles ap on ap.id = r.approved_by
      where r.id = $1 and r.property_id = $2`,
    [id, ctx.propertyId],
  );
  const r = rows[0];
  if (!r) throw new AppError("not_found", "Reservation not found.");
  const [history, payments, tasks, messages, balance] = await Promise.all([
    ctx.tx.query<{ fromStatus: string | null; toStatus: string; note: string | null; createdAt: string; who: string | null }>(
      `select h.from_status as "fromStatus", h.to_status as "toStatus", h.note, h.created_at as "createdAt", coalesce(p.full_name, p.email) as who
         from public.reservation_status_history h left join public.profiles p on p.id = h.changed_by where h.reservation_id = $1 order by h.created_at`,
      [id],
    ),
    ctx.tx.query<{ id: string; kind: string; amountMinor: number; currency: string; method: string; receivedOn: string; reference: string | null; notes: string | null }>(
      `select id, kind, amount_minor as "amountMinor", currency, method, received_on as "receivedOn", reference, notes from public.payments where reservation_id = $1 order by received_on, created_at`,
      [id],
    ),
    ctx.tx.query<{ id: string; title: string; kind: string; dueDate: string; status: string }>(
      `select id, title, kind, due_date as "dueDate", status from public.housekeeping_tasks where reservation_id = $1 order by due_date`,
      [id],
    ),
    ctx.tx.query<{ id: string; kind: string; subject: string; body: string; status: string; recipient: string | null; createdAt: string; sentAt: string | null; error: string | null }>(
      `select id, kind, subject, body, status, recipient, created_at as "createdAt", sent_at as "sentAt", error from public.notifications
        where reservation_id = $1 and audience = 'guest' order by created_at desc`,
      [id],
    ),
    reservationBalance(ctx, id),
  ]);
  return { ...r, history, payments, tasks, messages, balance };
}

export async function searchGuests(ctx: Ctx, q: string) {
  await requireRole(ctx, ["owner", "manager"]);
  const term = `%${q.trim().toLowerCase()}%`;
  return ctx.tx.query<{ id: string; fullName: string; email: string | null; phone: string | null; country: string | null; stays: number; lastStay: string | null; nextStay: string | null }>(
    `select g.id, g.full_name as "fullName", g.email, g.phone, g.country,
            count(r.id) filter (where r.status in ('confirmed','checked_in','checked_out'))::int as stays,
            max(r.check_in) filter (where r.check_in <= current_date and r.status in ('confirmed','checked_in','checked_out')) as "lastStay",
            min(r.check_in) filter (where r.check_in > current_date and r.status in ('awaiting_payment','confirmed')) as "nextStay"
       from public.guests g left join public.reservations r on r.guest_id = g.id
      where g.property_id = $1 and ($2 = '%%' or lower(g.full_name) like $2 or lower(coalesce(g.email,'')) like $2 or coalesce(g.phone,'') like $2)
      group by g.id order by max(r.check_in) desc nulls last, g.created_at desc limit 200`,
    [ctx.propertyId, term],
  );
}

export async function getGuest(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner", "manager"]);
  const g = (
    await ctx.tx.query<{ id: string; fullName: string; email: string | null; phone: string | null; country: string | null; notes: string | null; createdAt: string }>(
      `select id, full_name as "fullName", email, phone, country, notes, created_at as "createdAt" from public.guests where id = $1 and property_id = $2`,
      [id, ctx.propertyId],
    )
  )[0];
  if (!g) throw new AppError("not_found", "Guest not found.");
  const reservations = await ctx.tx.query<{ id: string; reference: string; status: ReservationStatus; source: BookingSource; checkIn: string; checkOut: string; adults: number; children: number; specialRequests: string | null; valueMinor: number | null; currency: string }>(
    `select id, reference, status, source, check_in as "checkIn", check_out as "checkOut", adults, children, special_requests as "specialRequests",
            coalesce(total_minor, quoted_total_minor) as "valueMinor", currency
       from public.reservations where guest_id = $1 order by check_in desc`,
    [id],
  );
  return { ...g, reservations };
}

export async function updateGuest(ctx: Ctx, id: string, patch: { fullName: string; email: string | null; phone: string | null; country: string | null; notes: string | null }) {
  await requireRole(ctx, ["owner", "manager"]);
  const rows = await ctx.tx.query<{ id: string }>(
    `update public.guests set full_name = $3, email = $4, phone = $5, country = $6, notes = $7, updated_at = now() where id = $1 and property_id = $2 returning id`,
    [id, ctx.propertyId, patch.fullName.trim(), patch.email?.trim().toLowerCase() || null, patch.phone?.trim() || null, patch.country?.trim() || null, patch.notes?.trim() || null],
  );
  if (!rows[0]) throw new AppError("not_found", "Guest not found.");
  await audit(ctx, "guest.update", "guest", id);
}

export async function calendarData(ctx: Ctx, from: string, to: string) {
  await requireRole(ctx, ["owner", "manager"]);
  const [reservations, blocks, external] = await Promise.all([
    ctx.tx.query<{ id: string; reference: string; status: string; source: BookingSource; start: string; end: string; guest: string | null }>(
      `select r.id, r.reference, r.status, r.source, r.check_in as start, r.check_out as "end", coalesce(g.full_name, r.contact->>'fullName') as guest
         from public.reservations r left join public.guests g on g.id = r.guest_id
        where r.property_id = $1 and r.status not in ('cancelled','rejected') and r.check_in < $3::date and r.check_out > $2::date order by r.check_in`,
      [ctx.propertyId, from, to],
    ),
    ctx.tx.query<{ id: string; start: string; end: string; reason: string | null }>(
      `select id, start_date as start, end_date as "end", reason from public.availability_blocks where property_id = $1 and start_date < $3::date and end_date > $2::date order by start_date`,
      [ctx.propertyId, from, to],
    ),
    ctx.tx.query<{ id: string; start: string; end: string; label: string; channel: string; summary: string | null }>(
      `select e.id, e.start_date as start, e.end_date as "end", c.label, c.channel, e.summary from public.imported_events e join public.channel_connections c on c.id = e.connection_id
        where e.property_id = $1 and e.status = 'active' and c.status <> 'disabled' and e.start_date < $3::date and e.end_date > $2::date order by e.start_date`,
      [ctx.propertyId, from, to],
    ),
  ]);
  // Potential double bookings: imported OTA events overlapping a date-holding direct reservation
  const overlaps = external.filter((e) =>
    reservations.some((r) => ["awaiting_payment", "confirmed", "checked_in"].includes(r.status) && r.source !== e.channel && r.start < e.end && e.start < r.end),
  );
  return { reservations, blocks, external, overlaps };
}

export async function listMembers(ctx: Ctx) {
  await requireRole(ctx, ["owner", "manager"]);
  return ctx.tx.query<{ id: string; userId: string; email: string; fullName: string | null; role: string; active: boolean }>(
    `select m.id, m.user_id as "userId", p.email, p.full_name as "fullName", m.role, m.active from public.memberships m join public.profiles p on p.id = m.user_id
      where m.property_id = $1 order by case m.role when 'owner' then 0 when 'manager' then 1 else 2 end, p.email`,
    [ctx.propertyId],
  );
}
