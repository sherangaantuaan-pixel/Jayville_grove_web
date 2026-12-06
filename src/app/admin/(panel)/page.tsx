import Link from "next/link";
import { load } from "@/server/auth/admin";
import { dashboardOverview } from "@/server/services/reports";
import { Badge, Card, Empty, LinkBtn, Notice, PageHeader, SourceTag, Stat, StatusBadge } from "@/components/admin/ui";
import { formatMoney, bpToPercent } from "@/lib/booking/money";
import { formatLongDate, formatShortDate } from "@/lib/booking/dates";
import type { ReservationStatus } from "@/lib/booking/status";

export const metadata = { title: "Overview" };

type Row = { id: string; reference: string; checkIn: string; checkOut: string; status: string; source: "direct"; guest: string | null; adults: number; children: number };

function List({ rows, empty, show = "both" }: { rows: Row[]; empty: string; show?: "in" | "out" | "both" }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-palm/8">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/admin/reservations/${r.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-palm">
            <span className="min-w-0">
              <span className="block truncate font-medium text-ink">{r.guest ?? "Guest details not recorded"}</span>
              <span className="text-xs text-muted">
                {r.reference} · {show === "out" ? `leaves ${formatShortDate(r.checkOut)}` : `${formatShortDate(r.checkIn)} → ${formatShortDate(r.checkOut)}`} · {r.adults + r.children} guests ·{" "}
                <SourceTag source={r.source} />
              </span>
            </span>
            <StatusBadge status={r.status as ReservationStatus} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function Overview({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const { data: o } = await load(["owner", "manager"], (ctx) => dashboardOverview(ctx));
  const m = o.month;
  const cur = m.currency;
  return (
    <>
      <PageHeader
        title="Today at the villa"
        description={formatLongDate(o.today)}
        actions={
          <>
            <LinkBtn href="/admin/reservations/new" variant="outline">Add reservation</LinkBtn>
            <LinkBtn href="/admin/calendar">Open calendar</LinkBtn>
          </>
        }
      />
      <Notice notice={sp.notice} error={sp.error} />

      {o.insights.length > 0 && (
        <section aria-label="Attention" className="mb-6 grid gap-2">
          {o.insights.slice(0, 6).map((i) => (
            <Link
              key={i.title}
              href={i.href ?? "/admin"}
              className={`flex flex-col gap-0.5 rounded-sm border-l-4 bg-white/70 px-4 py-3 text-sm hover:bg-white ${
                i.severity === "warning" ? "border-[#9b2c1f]" : i.severity === "attention" ? "border-gold" : "border-palm/40"
              }`}
            >
              <span className="font-medium text-ink">{i.title}</span>
              <span className="text-muted">{i.detail}</span>
              <span className="text-xs text-muted/80">Why: {i.why}</span>
            </Link>
          ))}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Arrivals today" value={o.arrivals.length} href="/admin/reservations?view=arrivals" />
        <Stat label="Departures today" value={o.departures.length} href="/admin/reservations?view=departures" />
        <Stat label="Pending requests" value={o.pending.length} tone={o.pending.length ? "warn" : "default"} href="/admin/reservations?status=pending" />
        <Stat label="Occupancy this month" value={bpToPercent(m.occupancyBp)} hint={`${m.occupiedNights} of ${m.nightsInMonth} nights`} href="/admin/reports" />
        <Stat label="Booked revenue (month)" value={formatMoney(m.grossMinor, cur)} hint={m.nightsMissingValue ? `${m.nightsMissingValue} nights without a recorded value` : "From reservations"} href="/admin/reports" />
        <Stat label="Expenses (month)" value={formatMoney(m.expensesMinor, cur)} href="/admin/finance" />
        <Stat label="Est. operating profit" value={formatMoney(m.profitMinor, cur)} hint="Net booked revenue − expenses" tone={m.profitMinor < 0 ? "warn" : "default"} href="/admin/reports" />
        <Stat label="Outstanding balances" value={formatMoney(o.outstandingMinor, cur)} hint={`${o.outstandingCount} reservation(s)`} tone={o.outstandingMinor > 0 ? "warn" : "default"} href="/admin/payments" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card title="Awaiting your approval" actions={<Link href="/admin/reservations?status=pending" className="text-xs text-palm underline">All</Link>}>
          <List rows={o.pending as Row[]} empty="No booking requests waiting." />
        </Card>
        <Card title="In the villa now">
          <List rows={o.inHouse as Row[]} empty="The villa is empty tonight." />
        </Card>
        <Card title="Arriving today">
          <List rows={o.arrivals as Row[]} empty="No arrivals today." show="in" />
        </Card>
        <Card title="Leaving today">
          <List rows={o.departures as Row[]} empty="No departures today." show="out" />
        </Card>
        <Card title="Next 30 days" actions={<Link href="/admin/reservations?view=arrivals" className="text-xs text-palm underline">All arrivals</Link>}>
          <List rows={o.upcoming as Row[]} empty="No confirmed arrivals in the next 30 days." />
          {o.external.length > 0 && (
            <div className="mt-3 border-t border-palm/10 pt-3">
              <p className="mb-1 text-xs text-muted">Blocked by other platforms (iCal — no guest details):</p>
              <ul className="text-sm">
                {o.external.map((e) => (
                  <li key={`${e.label}${e.start}`} className="flex justify-between py-0.5">
                    <span>{e.label}</span>
                    <span className="text-muted">{formatShortDate(e.start)} → {formatShortDate(e.end)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
        <Card title="Housekeeping due" actions={<Link href="/admin/housekeeping" className="text-xs text-palm underline">All tasks</Link>}>
          {o.tasks.length ? (
            <ul className="divide-y divide-palm/8 text-sm">
              {o.tasks.map((t) => (
                <li key={t.id} className="flex min-h-11 items-center justify-between gap-3 py-1.5">
                  <span>{t.title}</span>
                  <span className="flex items-center gap-2 text-xs text-muted">
                    {formatShortDate(t.dueDate)} <Badge tone={t.status}>{t.status.replace("_", " ")}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No cleaning tasks due in the next two days.</Empty>
          )}
        </Card>
      </div>
      <p className="mt-6 text-xs text-muted">
        All figures come from records in this system. Booked revenue uses the agreed value of each reservation (or the website estimate) spread across its nights;
        calendar blocks imported from Airbnb/Booking.com carry no revenue unless you record it.
      </p>
    </>
  );
}
