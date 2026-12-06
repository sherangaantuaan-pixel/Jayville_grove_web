import { load } from "@/server/auth/admin";
import { monthReport } from "@/server/services/reports";
import { EXPENSE_CATEGORIES, EXPENSE_LABEL } from "@/server/services/finance";
import { deleteExpenseAction, expenseAction } from "@/actions/admin";
import { Card, Empty, Field, inputCls, Notice, PageHeader, Stat, Table, Td } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";
import { formatMoney } from "@/lib/booking/money";
import { addMonths, monthStart, todayIn } from "@/lib/booking/dates";

export const metadata = { title: "Revenue & expenses" };

export default async function Finance({ searchParams }: { searchParams: Promise<{ m?: string; notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const start = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? `${sp.m}-01` : monthStart(todayIn());
  const { data } = await load(["owner", "manager"], async (ctx) => ({
    report: await monthReport(ctx, start),
    expenses: await ctx.tx.query<{ id: string; category: string; amountMinor: number; currency: string; incurredOn: string; description: string; vendor: string | null; attachmentUrl: string | null }>(
      `select id, category, amount_minor as "amountMinor", currency, incurred_on as "incurredOn", description, vendor, attachment_url as "attachmentUrl"
         from public.expenses where property_id = $1 and incurred_on >= $2::date and incurred_on < $3::date order by incurred_on desc`,
      [ctx.propertyId, start, addMonths(start, 1)],
    ),
  }));
  const r = data.report;
  const back = `/admin/finance?m=${start.slice(0, 7)}`;
  const label = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${start}T00:00:00Z`));
  return (
    <>
      <PageHeader
        title="Revenue & expenses"
        description={label}
        actions={
          <>
            <a href={`/admin/finance?m=${addMonths(start, -1).slice(0, 7)}`} className="inline-flex min-h-11 items-center rounded-sm border border-palm/35 px-4 text-sm text-palm">← Previous</a>
            <a href={`/admin/finance?m=${addMonths(start, 1).slice(0, 7)}`} className="inline-flex min-h-11 items-center rounded-sm border border-palm/35 px-4 text-sm text-palm">Next →</a>
          </>
        }
      />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Booked revenue" value={formatMoney(r.grossMinor, r.currency)} hint="Gross, spread by night" />
        <Stat label="OTA commission" value={formatMoney(r.commissionMinor, r.currency)} hint="Where recorded" />
        <Stat label="Expenses" value={formatMoney(r.expensesMinor, r.currency)} />
        <Stat label="Est. operating profit" value={formatMoney(r.profitMinor, r.currency)} tone={r.profitMinor < 0 ? "warn" : "default"} hint="Estimate — not accounting advice" />
        <Stat label="Payments received" value={formatMoney(r.receivedMinor, r.currency)} hint="Cash basis, net of refunds" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card title="Record an expense">
          <form action={expenseAction} className="space-y-2">
            <input type="hidden" name="back" value={back} />
            <Field label="Category" name="category"><select id="category" name="category" className={inputCls}>{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{EXPENSE_LABEL[c]}</option>)}</select></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={`Amount (${r.currency})`} name="amount"><input id="amount" name="amount" inputMode="decimal" required className={inputCls} /></Field>
              <Field label="Date" name="incurredOn"><input id="incurredOn" type="date" name="incurredOn" defaultValue={todayIn()} required className={inputCls} /></Field>
            </div>
            <Field label="Description" name="description"><input id="description" name="description" required className={inputCls} placeholder="e.g. Pool chemicals" /></Field>
            <Field label="Vendor" name="vendor"><input id="vendor" name="vendor" className={inputCls} /></Field>
            <Field label="Receipt link (optional)" name="attachmentUrl" hint="A https:// link, e.g. Google Drive. File upload arrives with Supabase Storage."><input id="attachmentUrl" name="attachmentUrl" type="url" className={inputCls} /></Field>
            <SubmitButton>Save expense</SubmitButton>
          </form>
        </Card>
        <Card title="Expenses this month" className="lg:col-span-2">
          {data.expenses.length ? (
            <Table head={["Date", "Category", "Description", "Vendor", "Amount", ""]}>
              {data.expenses.map((e) => (
                <tr key={e.id}>
                  <Td className="whitespace-nowrap">{e.incurredOn}</Td>
                  <Td>{EXPENSE_LABEL[e.category as keyof typeof EXPENSE_LABEL]}</Td>
                  <Td>{e.description}{e.attachmentUrl && <> · <a href={e.attachmentUrl} target="_blank" rel="noopener noreferrer" className="text-palm underline">receipt</a></>}</Td>
                  <Td>{e.vendor ?? "—"}</Td>
                  <Td className="whitespace-nowrap">{formatMoney(e.amountMinor, e.currency)}</Td>
                  <Td>
                    <form action={deleteExpenseAction}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="back" value={back} /><SubmitButton variant="ghost" confirm="Delete this expense? (Owner only)">Delete</SubmitButton></form>
                  </Td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty>No expenses recorded for this month.</Empty>
          )}
          {r.expensesByCategory.length > 0 && (
            <ul className="mt-4 grid grid-cols-2 gap-2 text-sm md:grid-cols-3">
              {r.expensesByCategory.map((c) => (
                <li key={c.category} className="flex justify-between rounded-sm bg-ivory px-3 py-2"><span className="text-muted">{EXPENSE_LABEL[c.category as keyof typeof EXPENSE_LABEL]}</span><span>{formatMoney(c.amountMinor, r.currency)}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
