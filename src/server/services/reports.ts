import { addDays, addMonths, daysInMonth, diffDays, monthStart, todayIn } from "@/lib/booking/dates";
import { SOURCE_LABEL, type BookingSource } from "@/lib/booking/status";
import { formatMoney } from "@/lib/booking/money";
import { requireRole, type Ctx } from "./context";

/**
 * Financial & occupancy reporting. Every number is derived from recorded data:
 *  • "Booked revenue" = agreed reservation value (or the website estimate if no value was entered),
 *    spread evenly across the stay's nights and attributed to the month each night falls in.
 *  • "Received" = payments an administrator recorded (cash basis), minus refunds.
 *  • OTA calendar blocks count as occupied nights but carry NO revenue unless the owner records it.
 */
export type MonthReport = {
  month: string;
  nightsInMonth: number;
  occupiedNights: number;
  directNights: number;
  otaBlockedNights: number;
  occupancyBp: number;
  grossMinor: number;
  commissionMinor: number;
  netMinor: number;
  nightsWithValue: number;
  nightsMissingValue: number;
  adrMinor: number | null;
  revparMinor: number;
  receivedMinor: number;
  expensesMinor: number;
  expensesByCategory: { category: string; amountMinor: number }[];
  profitMinor: number;
  bySource: { source: BookingSource; nights: number; grossMinor: number }[];
  currency: string;
};

export async function monthReport(ctx: Ctx, monthIso: string): Promise<MonthReport> {
  await requireRole(ctx, ["owner", "manager"]);
  const start = monthStart(monthIso);
  const end = addMonths(start, 1);
  const nightsInMonth = daysInMonth(start);
  const currency = (await ctx.tx.query<{ c: string }>(`select currency as c from public.properties where id = $1`, [ctx.propertyId]))[0].c;

  const res = await ctx.tx.query<{ source: BookingSource; checkIn: string; checkOut: string; value: number | null; commission: number | null }>(
    `select source, check_in as "checkIn", check_out as "checkOut", coalesce(total_minor, quoted_total_minor) as value, commission_minor as commission
       from public.reservations
      where property_id = $1 and status in ('awaiting_payment','confirmed','checked_in','checked_out')
        and check_in < $3::date and check_out > $2::date`,
    [ctx.propertyId, start, end],
  );
  let gross = 0;
  let commission = 0;
  let directNights = 0;
  let nightsWithValue = 0;
  let nightsMissingValue = 0;
  const bySource = new Map<BookingSource, { nights: number; grossMinor: number }>();
  for (const r of res) {
    const total = diffDays(r.checkIn, r.checkOut);
    const a = r.checkIn > start ? r.checkIn : start;
    const b = r.checkOut < end ? r.checkOut : end;
    const n = diffDays(a, b);
    if (n <= 0) continue;
    directNights += n;
    const share = r.value != null ? Math.round((r.value * n) / total) : 0;
    const comm = r.commission != null ? Math.round((r.commission * n) / total) : 0;
    if (r.value != null) nightsWithValue += n;
    else nightsMissingValue += n;
    gross += share;
    commission += comm;
    const s = bySource.get(r.source) ?? { nights: 0, grossMinor: 0 };
    s.nights += n;
    s.grossMinor += share;
    bySource.set(r.source, s);
  }

  // Nights blocked only by imported OTA calendars (not already counted as a reservation)
  const ota = await ctx.tx.query<{ n: number }>(
    `select count(*)::int as n from generate_series($2::date, $3::date - 1, interval '1 day') d
      where exists (select 1 from public.imported_events e join public.channel_connections c on c.id = e.connection_id
                     where e.property_id = $1 and e.status = 'active' and c.status <> 'disabled' and e.span @> d::date)
        and not exists (select 1 from public.reservations r where r.property_id = $1
                     and r.status in ('awaiting_payment','confirmed','checked_in','checked_out') and r.stay @> d::date)`,
    [ctx.propertyId, start, end],
  );
  const otaBlockedNights = ota[0].n;
  const occupiedNights = directNights + otaBlockedNights;

  const pay = await ctx.tx.query<{ received: number }>(
    `select coalesce(sum(case when kind = 'payment' then amount_minor else -amount_minor end), 0) as received
       from public.payments where property_id = $1 and received_on >= $2::date and received_on < $3::date`,
    [ctx.propertyId, start, end],
  );
  const exp = await ctx.tx.query<{ category: string; amountMinor: number }>(
    `select category, sum(amount_minor) as "amountMinor" from public.expenses
      where property_id = $1 and incurred_on >= $2::date and incurred_on < $3::date group by category order by 2 desc`,
    [ctx.propertyId, start, end],
  );
  const expenses = exp.reduce((s, e) => s + Number(e.amountMinor), 0);
  const net = gross - commission;
  return {
    month: start.slice(0, 7),
    nightsInMonth,
    occupiedNights,
    directNights,
    otaBlockedNights,
    occupancyBp: Math.round((occupiedNights * 10000) / nightsInMonth),
    grossMinor: gross,
    commissionMinor: commission,
    netMinor: net,
    nightsWithValue,
    nightsMissingValue,
    adrMinor: nightsWithValue ? Math.round(gross / nightsWithValue) : null,
    revparMinor: Math.round(gross / nightsInMonth),
    receivedMinor: Number(pay[0].received),
    expensesMinor: expenses,
    expensesByCategory: exp.map((e) => ({ category: e.category, amountMinor: Number(e.amountMinor) })),
    profitMinor: net - expenses,
    bySource: [...bySource.entries()].map(([source, v]) => ({ source, ...v })).sort((a, b) => b.nights - a.nights),
    currency,
  };
}

export async function outstandingBalances(ctx: Ctx) {
  await requireRole(ctx, ["owner", "manager"]);
  return ctx.tx.query<{ id: string; reference: string; checkIn: string; checkOut: string; guest: string | null; valueMinor: number; paidMinor: number; balanceMinor: number; currency: string }>(
    `select r.id, r.reference, r.check_in as "checkIn", r.check_out as "checkOut", coalesce(g.full_name, r.contact->>'fullName') as guest,
            coalesce(r.total_minor, r.quoted_total_minor) as "valueMinor", r.currency,
            coalesce(sum(case when p.kind = 'payment' then p.amount_minor else -p.amount_minor end), 0) as "paidMinor",
            coalesce(r.total_minor, r.quoted_total_minor) - coalesce(sum(case when p.kind = 'payment' then p.amount_minor else -p.amount_minor end), 0) as "balanceMinor"
       from public.reservations r
       left join public.guests g on g.id = r.guest_id
       left join public.payments p on p.reservation_id = r.id
      where r.property_id = $1 and r.status in ('awaiting_payment','confirmed','checked_in','checked_out')
        and coalesce(r.total_minor, r.quoted_total_minor) is not null
      group by r.id, g.full_name
     having coalesce(r.total_minor, r.quoted_total_minor) - coalesce(sum(case when p.kind = 'payment' then p.amount_minor else -p.amount_minor end), 0) > 0
      order by r.check_in`,
    [ctx.propertyId],
  );
}

export type Insight = { severity: "info" | "attention" | "warning"; title: string; detail: string; why: string; href?: string };

/** Deterministic, explainable rules — not AI predictions. */
export async function ownerInsights(ctx: Ctx, now = new Date()): Promise<Insight[]> {
  await requireRole(ctx, ["owner", "manager"]);
  const tz = (await ctx.tx.query<{ tz: string; min: number; stale: number }>(
    `select p.timezone as tz, s.min_nights as min, s.sync_stale_hours as stale from public.properties p join public.property_settings s on s.property_id = p.id where p.id = $1`,
    [ctx.propertyId],
  ))[0];
  const today = todayIn(tz.tz, now);
  const out: Insight[] = [];

  const pending = await ctx.tx.query<{ n: number; oldest: string | null }>(
    `select count(*)::int as n, min(created_at) as oldest from public.reservations where property_id = $1 and status = 'pending'`,
    [ctx.propertyId],
  );
  if (pending[0].n > 0) {
    const hours = pending[0].oldest ? Math.floor((now.getTime() - new Date(pending[0].oldest).getTime()) / 3_600_000) : 0;
    out.push({
      severity: hours >= 24 ? "warning" : "attention",
      title: `${pending[0].n} booking request${pending[0].n === 1 ? "" : "s"} awaiting your decision`,
      detail: hours >= 24 ? `The oldest has waited ${hours} hours.` : "Guests are waiting for your reply.",
      why: "Requests are not confirmed until you approve them; quick replies convert better.",
      href: "/admin/reservations?status=pending",
    });
  }

  const due = (await outstandingBalances(ctx)).filter((b) => b.checkIn <= addDays(today, 14) && b.checkOut >= today);
  if (due.length) {
    const total = due.reduce((s, b) => s + Number(b.balanceMinor), 0);
    out.push({
      severity: "attention",
      title: `${due.length} upcoming stay${due.length === 1 ? " has" : "s have"} an unpaid balance`,
      detail: `${formatMoney(total, due[0].currency)} outstanding for arrivals in the next 14 days.`,
      why: "Agreed reservation value minus payments you have recorded.",
      href: "/admin/payments",
    });
  }

  const channels = await ctx.tx.query<{ label: string; status: string; stale: boolean; err: string | null }>(
    `select label, status, last_error as err, (status = 'active' and (last_success_at is null or last_success_at < now() - make_interval(hours => $2))) as stale
       from public.channel_connections where property_id = $1 and channel in ('airbnb','booking_com')`,
    [ctx.propertyId, tz.stale],
  );
  for (const c of channels) {
    if (c.status === "not_connected")
      out.push({ severity: "info", title: `${c.label} calendar not connected`, detail: "Direct availability cannot include bookings made on this platform yet.", why: "No calendar link has been added.", href: "/admin/channels" });
    else if (c.status === "error")
      out.push({ severity: "warning", title: `${c.label} sync failed`, detail: c.err ?? "The last sync did not succeed.", why: "Existing blocks were kept, but new bookings may be missing.", href: "/admin/channels" });
    else if (c.stale)
      out.push({ severity: "warning", title: `${c.label} calendar is out of date`, detail: `No successful sync in over ${tz.stale} hours.`, why: "iCal feeds only update when we fetch them.", href: "/admin/channels" });
  }

  const maint = await ctx.tx.query<{ n: number }>(
    `select count(*)::int as n from public.maintenance_requests where property_id = $1 and status in ('open','in_progress') and due_date < $2::date`,
    [ctx.propertyId, today],
  );
  if (maint[0].n) out.push({ severity: "warning", title: `${maint[0].n} overdue maintenance item${maint[0].n === 1 ? "" : "s"}`, detail: "Past the due date and not completed.", why: "Due date earlier than today.", href: "/admin/maintenance" });

  const low = await ctx.tx.query<{ name: string }>(
    `select name from public.inventory_items where property_id = $1 and quantity <= reorder_level and reorder_level > 0 order by name limit 6`,
    [ctx.propertyId],
  );
  if (low.length) out.push({ severity: "attention", title: "Restock suggested", detail: low.map((l) => l.name).join(", "), why: "Quantity is at or below the reorder level you set.", href: "/admin/inventory" });

  // Gaps between stays in the next 90 days that are shorter than the minimum stay
  const stays = await ctx.tx.query<{ start: string; end: string }>(
    `select start, "end" from (
       select check_in as start, check_out as "end" from public.reservations where property_id = $1 and status in ('awaiting_payment','confirmed','checked_in') and check_out > $2::date and check_in < $3::date
       union all select start_date, end_date from public.imported_events where property_id = $1 and status = 'active' and end_date > $2::date and start_date < $3::date
       union all select start_date, end_date from public.availability_blocks where property_id = $1 and end_date > $2::date and start_date < $3::date) x order by 1`,
    [ctx.propertyId, today, addDays(today, 90)],
  );
  let cursor: string | null = null;
  const gaps: string[] = [];
  for (const s of stays) {
    if (cursor && s.start > cursor) {
      const g = diffDays(cursor, s.start);
      if (g >= 1 && g <= Math.max(3, tz.min - 1)) gaps.push(`${cursor} (${g} night${g === 1 ? "" : "s"})`);
    }
    if (!cursor || s.end > cursor) cursor = s.end;
  }
  if (gaps.length)
    out.push({
      severity: "info",
      title: `${gaps.length} short gap${gaps.length === 1 ? "" : "s"} between stays`,
      detail: gaps.slice(0, 4).join(" · "),
      why: tz.min > 1 ? `Gaps shorter than your ${tz.min}-night minimum cannot be booked; consider a shorter minimum for them.` : "Short gaps are often hard to fill — consider a last-minute offer.",
      href: "/admin/calendar",
    });

  // Busy period ahead
  const busy = await ctx.tx.query<{ n: number }>(
    `select count(*)::int as n from generate_series($2::date, $2::date + 29, interval '1 day') d
      where exists (select 1 from public.reservations r where r.property_id = $1 and r.status in ('awaiting_payment','confirmed','checked_in') and r.stay @> d::date)
         or exists (select 1 from public.imported_events e where e.property_id = $1 and e.status = 'active' and e.span @> d::date)`,
    [ctx.propertyId, today],
  );
  if (busy[0].n >= 24)
    out.push({ severity: "info", title: "Busy month ahead", detail: `${busy[0].n} of the next 30 nights are occupied.`, why: "Occupied nights from reservations and OTA calendars.", href: "/admin/calendar" });

  // Source concentration over the last 180 days
  const mix = await ctx.tx.query<{ source: BookingSource; n: number }>(
    `select source, sum(check_out - check_in)::int as n from public.reservations where property_id = $1 and status in ('confirmed','checked_in','checked_out')
       and check_in >= $2::date - 180 and check_in <= $2::date group by source`,
    [ctx.propertyId, today],
  );
  const totalNights = mix.reduce((s, m) => s + m.n, 0);
  const top = [...mix].sort((a, b) => b.n - a.n)[0];
  if (top && totalNights >= 20 && top.n / totalNights > 0.7)
    out.push({
      severity: "info",
      title: `Most nights come from ${SOURCE_LABEL[top.source]}`,
      detail: `${Math.round((top.n / totalNights) * 100)}% of booked nights in the last 6 months.`,
      why: "Relying on one channel increases commission costs and risk; direct bookings avoid OTA fees.",
      href: "/admin/reports",
    });

  // Maintenance spend trend (last 90 days vs the 90 before)
  const spend = await ctx.tx.query<{ recent: number; previous: number }>(
    `select coalesce(sum(amount_minor) filter (where incurred_on > $2::date - 90), 0) as recent,
            coalesce(sum(amount_minor) filter (where incurred_on <= $2::date - 90 and incurred_on > $2::date - 180), 0) as previous
       from public.expenses where property_id = $1 and category in ('repairs','pool')`,
    [ctx.propertyId, today],
  );
  const { recent, previous } = { recent: Number(spend[0].recent), previous: Number(spend[0].previous) };
  if (previous > 0 && recent > previous * 1.3)
    out.push({
      severity: "attention",
      title: "Maintenance spending is rising",
      detail: `Repairs and pool costs are up ${Math.round(((recent - previous) / previous) * 100)}% on the previous 90 days.`,
      why: "Compares recorded repair + pool expenses for the last 90 days with the 90 days before.",
      href: "/admin/finance",
    });
  return out;
}

export async function dashboardOverview(ctx: Ctx, now = new Date()) {
  await requireRole(ctx, ["owner", "manager"]);
  const tz = (await ctx.tx.query<{ tz: string }>(`select timezone as tz from public.properties where id = $1`, [ctx.propertyId]))[0].tz;
  const today = todayIn(tz, now);
  type R = { id: string; reference: string; checkIn: string; checkOut: string; status: string; source: BookingSource; guest: string | null; adults: number; children: number };
  const sel = `select r.id, r.reference, r.check_in as "checkIn", r.check_out as "checkOut", r.status, r.source, r.adults, r.children,
                      coalesce(g.full_name, r.contact->>'fullName') as guest
                 from public.reservations r left join public.guests g on g.id = r.guest_id where r.property_id = $1`;
  const [arrivals, departures, inHouse, pending, upcoming] = await Promise.all([
    ctx.tx.query<R>(`${sel} and r.check_in = $2::date and r.status in ('awaiting_payment','confirmed','checked_in') order by r.check_in`, [ctx.propertyId, today]),
    ctx.tx.query<R>(`${sel} and r.check_out = $2::date and r.status in ('confirmed','checked_in','checked_out') order by r.check_out`, [ctx.propertyId, today]),
    ctx.tx.query<R>(`${sel} and r.check_in <= $2::date and r.check_out > $2::date and r.status in ('confirmed','checked_in') order by r.check_in`, [ctx.propertyId, today]),
    ctx.tx.query<R>(`${sel} and r.status = 'pending' order by r.created_at limit 10`, [ctx.propertyId]),
    ctx.tx.query<R>(`${sel} and r.check_in > $2::date and r.check_in <= $2::date + 30 and r.status in ('awaiting_payment','confirmed') order by r.check_in limit 10`, [ctx.propertyId, today]),
  ]);
  const external = await ctx.tx.query<{ start: string; end: string; label: string }>(
    `select e.start_date as start, e.end_date as "end", c.label from public.imported_events e join public.channel_connections c on c.id = e.connection_id
      where e.property_id = $1 and e.status = 'active' and e.end_date > $2::date and e.start_date <= $2::date + 30 order by 1 limit 10`,
    [ctx.propertyId, today],
  );
  const tasks = await ctx.tx.query<{ id: string; title: string; dueDate: string; status: string; priority: string }>(
    `select id, title, due_date as "dueDate", status, priority from public.housekeeping_tasks
      where property_id = $1 and status in ('open','in_progress') and due_date <= $2::date + 2 order by due_date limit 8`,
    [ctx.propertyId, today],
  );
  const month = await monthReport(ctx, today);
  const outstanding = await outstandingBalances(ctx);
  const insights = await ownerInsights(ctx, now);
  return {
    today,
    arrivals,
    departures,
    inHouse,
    pending,
    upcoming,
    external,
    tasks,
    month,
    outstandingMinor: outstanding.reduce((s, b) => s + Number(b.balanceMinor), 0),
    outstandingCount: outstanding.length,
    insights,
  };
}
