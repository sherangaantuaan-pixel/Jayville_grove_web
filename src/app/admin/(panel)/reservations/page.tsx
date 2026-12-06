import Link from "next/link";
import { load } from "@/server/auth/admin";
import { listReservations, type ReservationFilters } from "@/server/services/queries";
import { Empty, inputCls, LinkBtn, Notice, PageHeader, SourceTag, StatusBadge, Table, Td } from "@/components/admin/ui";
import { formatMoney } from "@/lib/booking/money";
import { formatShortDate, todayIn } from "@/lib/booking/dates";
import { RESERVATION_STATUSES, SOURCES, SOURCE_LABEL, STATUS_LABEL } from "@/lib/booking/status";

export const metadata = { title: "Reservations" };

const VIEWS = [
  ["upcoming", "Upcoming"],
  ["arrivals", "Arrivals"],
  ["departures", "Departures"],
  ["past", "Past"],
  ["all", "All"],
] as const;

export default async function Reservations({ searchParams }: { searchParams: Promise<ReservationFilters & { notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const view = sp.view ?? (sp.status ? "all" : "upcoming");
  const { data: rows } = await load(["owner", "manager"], (ctx) => listReservations(ctx, { ...sp, view }, todayIn("Asia/Colombo")));
  const q = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ view, status: sp.status, source: sp.source, payment: sp.payment, q: sp.q, from: sp.from, to: sp.to, ...patch })) if (v) p.set(k, v);
    return `/admin/reservations?${p}`;
  };
  return (
    <>
      <PageHeader title="Reservations" description="Every booking request, direct stay and OTA reservation in one place." actions={<LinkBtn href="/admin/reservations/new">Add reservation</LinkBtn>} />
      <Notice notice={sp.notice} error={sp.error} />
      <nav aria-label="Views" className="mb-4 flex flex-wrap gap-1">
        {VIEWS.map(([v, label]) => (
          <Link key={v} href={q({ view: v })} aria-current={view === v ? "page" : undefined} className={`min-h-10 rounded-sm px-3 py-2 text-sm ${view === v ? "bg-palm text-ivory" : "border border-palm/20 text-palm hover:border-palm"}`}>
            {label}
          </Link>
        ))}
        <Link href="/admin/reservations?status=pending" className={`min-h-10 rounded-sm px-3 py-2 text-sm ${sp.status === "pending" ? "bg-gold text-palm-950" : "border border-gold/60 text-gold-ink"}`}>
          Pending requests
        </Link>
      </nav>
      <form className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-6" role="search">
        <input type="hidden" name="view" value={view} />
        <input name="q" defaultValue={sp.q} placeholder="Name, email or reference" aria-label="Search" className={`${inputCls} col-span-2`} />
        <select name="status" defaultValue={sp.status ?? "all"} aria-label="Status" className={inputCls}>
          <option value="all">Any status</option>
          {RESERVATION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select name="source" defaultValue={sp.source ?? "all"} aria-label="Channel" className={inputCls}>
          <option value="all">Any channel</option>
          {SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
        </select>
        <select name="payment" defaultValue={sp.payment ?? ""} aria-label="Payment" className={inputCls}>
          <option value="">Any payment</option>
          <option value="unpaid">Unpaid</option>
          <option value="partial">Part-paid</option>
          <option value="paid">Paid in full</option>
        </select>
        <div className="col-span-2 grid grid-cols-[1fr_1fr_auto] gap-2 md:col-span-6 md:max-w-xl">
          <input type="date" name="from" defaultValue={sp.from} aria-label="Stays after" className={inputCls} />
          <input type="date" name="to" defaultValue={sp.to} aria-label="Stays before" className={inputCls} />
          <button className="min-h-11 rounded-sm border border-palm/35 px-4 text-sm text-palm">Filter</button>
        </div>
      </form>
      {rows.length ? (
        <Table head={["Reference", "Guest", "Dates", "Nights", "Guests", "Channel", "Status", "Value", "Paid"]}>
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-white/60">
              <Td>
                <Link href={`/admin/reservations/${r.id}`} className="font-medium text-palm underline-offset-4 hover:underline">{r.reference}</Link>
              </Td>
              <Td>{r.guest ?? <span className="text-muted">—</span>}</Td>
              <Td className="whitespace-nowrap">{formatShortDate(r.checkIn)} → {formatShortDate(r.checkOut)}</Td>
              <Td>{r.nights}</Td>
              <Td>{r.adults + r.children}</Td>
              <Td><SourceTag source={r.source} /></Td>
              <Td><StatusBadge status={r.status} /></Td>
              <Td className="whitespace-nowrap">{r.valueMinor != null ? formatMoney(r.valueMinor, r.currency) : <span className="text-muted">Not set</span>}</Td>
              <Td className="whitespace-nowrap">{formatMoney(r.paidMinor, r.currency)}</Td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty action={<LinkBtn href="/admin/reservations/new" variant="outline">Add a reservation</LinkBtn>}>No reservations match these filters.</Empty>
      )}
    </>
  );
}
