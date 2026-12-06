import { load } from "@/server/auth/admin";
import { monthReport, ownerInsights } from "@/server/services/reports";
import { Card, Notice, PageHeader, Stat, Table, Td } from "@/components/admin/ui";
import { bpToPercent, formatMoney } from "@/lib/booking/money";
import { addMonths, monthStart, todayIn } from "@/lib/booking/dates";
import { SOURCE_LABEL } from "@/lib/booking/status";

export const metadata = { title: "Reports" };

export default async function Reports({ searchParams }: { searchParams: Promise<{ m?: string; notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const current = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? `${sp.m}-01` : monthStart(todayIn());
  const months = Array.from({ length: 6 }, (_, i) => addMonths(current, i - 5));
  const { data } = await load(["owner", "manager"], async (ctx) => {
    const trend = [];
    for (const m of months) trend.push(await monthReport(ctx, m));
    return { trend, insights: await ownerInsights(ctx) };
  });
  const r = data.trend.at(-1)!;
  const cur = r.currency;
  const maxGross = Math.max(1, ...data.trend.map((t) => t.grossMinor));
  const label = (m: string) => new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));
  return (
    <>
      <PageHeader
        title="Reports"
        description="Derived only from recorded reservations, payments and expenses. Estimates are labelled."
        actions={
          <>
            <a href={`/admin/reports?m=${addMonths(current, -1).slice(0, 7)}`} className="inline-flex min-h-11 items-center rounded-sm border border-palm/35 px-4 text-sm text-palm">←</a>
            <a href={`/admin/reports?m=${addMonths(current, 1).slice(0, 7)}`} className="inline-flex min-h-11 items-center rounded-sm border border-palm/35 px-4 text-sm text-palm">→</a>
            <a href={`/admin/reports/export?type=reservations&m=${current.slice(0, 7)}`} className="inline-flex min-h-11 items-center rounded-sm bg-palm px-4 text-sm text-ivory">Export CSV</a>
          </>
        }
      />
      <Notice notice={sp.notice} error={sp.error} />
      <h2 className="mb-3 font-display text-2xl text-palm">{new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${current}T00:00:00Z`))}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Occupancy" value={bpToPercent(r.occupancyBp)} hint={`${r.directNights} booked + ${r.otaBlockedNights} OTA-blocked of ${r.nightsInMonth} nights`} />
        <Stat label="Average daily rate" value={r.adrMinor != null ? formatMoney(r.adrMinor, cur) : "—"} hint="Booked revenue ÷ nights with a value" />
        <Stat label="Revenue per available night" value={formatMoney(r.revparMinor, cur)} hint="Booked revenue ÷ nights in month" />
        <Stat label="Net booked revenue" value={formatMoney(r.netMinor, cur)} hint="After recorded OTA commission" />
      </div>
      {r.nightsMissingValue > 0 && (
        <p className="mt-3 rounded-sm border-l-2 border-gold bg-white/70 px-4 py-2 text-sm text-muted">
          {r.nightsMissingValue} booked night(s) this month have no recorded value (e.g. OTA bookings). Enter their booking value on the reservation for accurate revenue.
        </p>
      )}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card title="Six-month trend">
          <Table head={["Month", "Occupancy", "Booked revenue", "Expenses", "Est. profit"]}>
            {data.trend.map((t) => (
              <tr key={t.month}>
                <Td>{label(t.month)}</Td>
                <Td>{bpToPercent(t.occupancyBp)}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <span aria-hidden="true" className="h-2 rounded-sm bg-palm" style={{ width: `${Math.round((t.grossMinor / maxGross) * 80)}px` }} />
                    {formatMoney(t.grossMinor, cur)}
                  </div>
                </Td>
                <Td>{formatMoney(t.expensesMinor, cur)}</Td>
                <Td className={t.profitMinor < 0 ? "text-[#9b2c1f]" : ""}>{formatMoney(t.profitMinor, cur)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title="Booking source contribution (this month)">
          {r.bySource.length ? (
            <ul className="space-y-2 text-sm">
              {r.bySource.map((s) => (
                <li key={s.source}>
                  <div className="flex justify-between"><span>{SOURCE_LABEL[s.source]}</span><span className="text-muted">{s.nights} nights · {formatMoney(s.grossMinor, cur)}</span></div>
                  <div className="mt-1 h-2 rounded-sm bg-sand"><div className="h-2 rounded-sm bg-palm" style={{ width: `${Math.round((s.nights / Math.max(1, r.directNights)) * 100)}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No booked nights this month.</p>
          )}
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            {(["reservations", "payments", "expenses"] as const).map((t) => (
              <a key={t} href={`/admin/reports/export?type=${t}&m=${current.slice(0, 7)}`} className="inline-flex min-h-11 items-center rounded-sm border border-palm/35 px-3 text-palm">Download {t} (CSV)</a>
            ))}
          </div>
        </Card>
        <Card title="Owner insights (rule-based)" className="lg:col-span-2">
          {data.insights.length ? (
            <ul className="divide-y divide-palm/8 text-sm">
              {data.insights.map((i) => (
                <li key={i.title} className="py-2.5">
                  <p className="font-medium">{i.title}</p>
                  <p className="text-muted">{i.detail}</p>
                  <p className="text-xs text-muted/80">How this is calculated: {i.why}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Nothing needs attention right now.</p>
          )}
        </Card>
      </div>
      <p className="mt-6 text-xs text-muted">These reports support management decisions. They are not certified accounting and do not determine tax obligations.</p>
    </>
  );
}
