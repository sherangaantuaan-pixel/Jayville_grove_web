import Link from "next/link";
import { load } from "@/server/auth/admin";
import { calendarData } from "@/server/services/queries";
import { blockAction, unblockAction } from "@/actions/admin";
import { Card, Field, inputCls, Notice, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";
import { addDays, addMonths, daysInMonth, formatShortDate, isoWeekday, monthStart, todayIn } from "@/lib/booking/dates";
import { SOURCE_LABEL } from "@/lib/booking/status";

export const metadata = { title: "Availability calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string; notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const today = todayIn();
  const start = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? `${sp.m}-01` : monthStart(today);
  const end = addMonths(start, 1);
  const { data } = await load(["owner", "manager"], (ctx) => calendarData(ctx, start, end));
  const days = Array.from({ length: daysInMonth(start) }, (_, i) => addDays(start, i));
  const offset = isoWeekday(start) - 1;
  const label = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${start}T00:00:00Z`));
  const occupant = (d: string) => ({
    res: data.reservations.filter((r) => d >= r.start && d < r.end),
    block: data.blocks.filter((b) => d >= b.start && d < b.end),
    ext: data.external.filter((e) => d >= e.start && d < e.end),
  });
  const back = `/admin/calendar?m=${start.slice(0, 7)}`;

  return (
    <>
      <PageHeader title="Availability calendar" description="Direct reservations, owner blocks and dates blocked by Airbnb / Booking.com (iCal)." />
      <Notice notice={sp.notice} error={sp.error} />
      {data.overlaps.length > 0 && (
        <div role="alert" className="mb-4 border-l-4 border-[#9b2c1f] bg-[#9b2c1f]/6 px-4 py-3 text-sm text-[#7a2a1d]">
          <strong>Possible double booking:</strong>{" "}
          {data.overlaps.map((o) => `${o.label} ${formatShortDate(o.start)}–${formatShortDate(o.end)}`).join(", ")} overlap a direct reservation. Check the platform and resolve it — imported events are never deleted automatically.
        </div>
      )}
      <div className="mb-3 flex items-center justify-between">
        <Link href={`/admin/calendar?m=${addMonths(start, -1).slice(0, 7)}`} className="min-h-11 rounded-sm border border-palm/25 px-4 py-2.5 text-sm text-palm">← Previous</Link>
        <h2 className="font-display text-2xl text-palm">{label}</h2>
        <Link href={`/admin/calendar?m=${end.slice(0, 7)}`} className="min-h-11 rounded-sm border border-palm/25 px-4 py-2.5 text-sm text-palm">Next →</Link>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-sm border border-palm/12 bg-palm/12 text-xs">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="bg-ivory px-1 py-1.5 text-center font-label tracking-[0.12em] text-muted uppercase">{d}</div>
        ))}
        {Array.from({ length: offset }, (_, i) => <div key={`o${i}`} className="bg-ivory/50" />)}
        {days.map((d) => {
          const o = occupant(d);
          const isToday = d === today;
          return (
            <div key={d} className={`min-h-20 bg-white/80 p-1 md:min-h-24 ${isToday ? "ring-2 ring-gold ring-inset" : ""}`}>
              <p className={`text-[0.7rem] ${d < today ? "text-muted/60" : "text-muted"}`}>{Number(d.slice(8))}</p>
              <div className="mt-0.5 space-y-0.5">
                {o.res.map((r) => (
                  <Link key={r.id} href={`/admin/reservations/${r.id}`} title={`${r.reference} ${r.guest ?? ""}`} className={`block truncate rounded-[2px] px-1 py-0.5 text-[0.66rem] leading-tight ${r.status === "pending" ? "border border-dashed border-gold bg-[#f4e3b5]/60 text-[#5b4300]" : "bg-palm text-ivory"}`}>
                    {d === r.start ? "▸ " : ""}{r.guest?.split(" ")[0] ?? r.reference}{r.status === "pending" ? " (req.)" : ""}
                  </Link>
                ))}
                {o.block.map((b) => <span key={b.id} title={b.reason ?? "Blocked"} className="block truncate rounded-[2px] bg-[#6b5b3e] px-1 py-0.5 text-[0.66rem] text-ivory">Blocked</span>)}
                {o.ext.map((e) => <span key={e.id} title={`${e.label} (${e.summary ?? "Reserved"})`} className={`block truncate rounded-[2px] px-1 py-0.5 text-[0.66rem] ${e.channel === "airbnb" ? "bg-[#f3d3d0] text-[#7a2a1d]" : "bg-[#d4e1f2] text-[#1f4466]"}`}>{SOURCE_LABEL[e.channel as "airbnb"] ?? e.label}</span>)}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
        <span><span className="mr-1 inline-block h-2.5 w-2.5 bg-palm align-middle" />Reservation</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 border border-dashed border-gold bg-[#f4e3b5] align-middle" />Request (does not hold dates)</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 bg-[#6b5b3e] align-middle" />Owner block</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 bg-[#f3d3d0] align-middle" />Airbnb</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 bg-[#d4e1f2] align-middle" />Booking.com</span>
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card title="Block dates">
          <form action={blockAction} className="grid grid-cols-2 gap-2 md:items-end">
            <input type="hidden" name="back" value={back} />
            <Field label="From (first night)" name="startDate"><input id="startDate" type="date" name="startDate" required className={inputCls} /></Field>
            <Field label="Until (day free again)" name="endDate"><input id="endDate" type="date" name="endDate" required className={inputCls} /></Field>
            <div className="col-span-2"><Field label="Reason (private)" name="reason"><input id="reason" name="reason" className={inputCls} placeholder="e.g. Pool maintenance, family stay" /></Field></div>
            <SubmitButton>Block these dates</SubmitButton>
          </form>
          <p className="mt-2 text-xs text-muted">Blocks appear as unavailable on the website and in your export feed for Airbnb / Booking.com.</p>
        </Card>
        <Card title="Blocks this month">
          {data.blocks.length ? (
            <ul className="divide-y divide-palm/8 text-sm">
              {data.blocks.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 py-2">
                  <span>{formatShortDate(b.start)} → {formatShortDate(b.end)} <span className="text-muted">· {b.reason ?? "No reason"}</span></span>
                  <form action={unblockAction}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="back" value={back} /><SubmitButton variant="ghost" confirm="Remove this block?">Remove</SubmitButton></form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No owner blocks this month.</p>
          )}
        </Card>
      </div>
    </>
  );
}
