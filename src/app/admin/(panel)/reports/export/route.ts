import { NextResponse, type NextRequest } from "next/server";
import { currentSession } from "@/server/auth/admin";
import { withMember } from "@/server/auth/session";
import { requireRole } from "@/server/services/context";
import { addMonths, monthStart, todayIn } from "@/lib/booking/dates";
import { toDecimalString } from "@/lib/booking/money";

export const dynamic = "force-dynamic";

/** CSV cells: quote everything and neutralise spreadsheet formula injection. */
const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
const money = (v: unknown) => (v == null ? "" : toDecimalString(Number(v)));

export async function GET(request: NextRequest) {
  const sess = await currentSession();
  if (!sess) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const type = request.nextUrl.searchParams.get("type") ?? "reservations";
  const m = request.nextUrl.searchParams.get("m");
  const start = m && /^\d{4}-\d{2}$/.test(m) ? `${m}-01` : monthStart(todayIn());
  const end = addMonths(start, 1);
  try {
    const rows = await withMember(sess, async (ctx) => {
      await requireRole(ctx, ["owner", "manager"]);
      if (type === "payments") {
        const r = await ctx.tx.query<Record<string, unknown>>(
          `select p.received_on, r.reference, p.kind, p.amount_minor, p.currency, p.method, p.reference as payment_reference
             from public.payments p join public.reservations r on r.id = p.reservation_id
            where p.property_id = $1 and p.received_on >= $2::date and p.received_on < $3::date order by p.received_on`,
          [ctx.propertyId, start, end],
        );
        return [["Date", "Reservation", "Type", "Amount", "Currency", "Method", "Reference"], ...r.map((x) => [x.received_on, x.reference, x.kind, money(x.amount_minor), x.currency, x.method, x.payment_reference])];
      }
      if (type === "expenses") {
        const r = await ctx.tx.query<Record<string, unknown>>(
          `select incurred_on, category, description, vendor, amount_minor, currency from public.expenses where property_id = $1 and incurred_on >= $2::date and incurred_on < $3::date order by incurred_on`,
          [ctx.propertyId, start, end],
        );
        return [["Date", "Category", "Description", "Vendor", "Amount", "Currency"], ...r.map((x) => [x.incurred_on, x.category, x.description, x.vendor, money(x.amount_minor), x.currency])];
      }
      const r = await ctx.tx.query<Record<string, unknown>>(
        `select r.reference, r.status, r.source, r.check_in, r.check_out, (r.check_out - r.check_in) as nights, r.adults, r.children,
                coalesce(r.total_minor, r.quoted_total_minor) as value, r.commission_minor, r.currency,
                coalesce((select sum(case when p.kind = 'payment' then p.amount_minor else -p.amount_minor end) from public.payments p where p.reservation_id = r.id), 0) as paid
           from public.reservations r where r.property_id = $1 and r.check_in < $3::date and r.check_out > $2::date order by r.check_in`,
        [ctx.propertyId, start, end],
      );
      return [
        ["Reference", "Status", "Channel", "Check-in", "Check-out", "Nights", "Adults", "Children", "Booking value", "Commission", "Received", "Currency"],
        ...r.map((x) => [x.reference, x.status, x.source, x.check_in, x.check_out, x.nights, x.adults, x.children, money(x.value), money(x.commission_minor), money(x.paid), x.currency]),
      ];
    });
    const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="jay-ville-grove-${type}-${start.slice(0, 7)}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not permitted" }, { status: 403 });
  }
}
