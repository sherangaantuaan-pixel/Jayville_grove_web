import Link from "next/link";
import { load } from "@/server/auth/admin";
import { outstandingBalances } from "@/server/services/reports";
import { Card, Empty, Notice, PageHeader, Table, Td } from "@/components/admin/ui";
import { formatMoney } from "@/lib/booking/money";
import { formatShortDate } from "@/lib/booking/dates";
import { PAYMENT_METHOD_LABEL } from "@/server/services/finance";

export const metadata = { title: "Payments" };

export default async function Payments({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const { data } = await load(["owner", "manager"], async (ctx) => ({
    outstanding: await outstandingBalances(ctx),
    recent: await ctx.tx.query<{ id: string; kind: string; amountMinor: number; currency: string; method: string; receivedOn: string; reference: string | null; reservationId: string; bookingRef: string; guest: string | null }>(
      `select p.id, p.kind, p.amount_minor as "amountMinor", p.currency, p.method, p.received_on as "receivedOn", p.reference,
              r.id as "reservationId", r.reference as "bookingRef", coalesce(g.full_name, r.contact->>'fullName') as guest
         from public.payments p join public.reservations r on r.id = p.reservation_id left join public.guests g on g.id = r.guest_id
        where p.property_id = $1 order by p.received_on desc, p.created_at desc limit 100`,
      [ctx.propertyId],
    ),
  }));
  const total = data.outstanding.reduce((s, b) => s + Number(b.balanceMinor), 0);
  return (
    <>
      <PageHeader title="Payments" description="Manual payment tracking: bank transfers, cash and other recorded payments. Record payments on each reservation." />
      <Notice notice={sp.notice} error={sp.error} />
      <Card title={`Outstanding balances · ${formatMoney(total)}`} className="mb-4">
        {data.outstanding.length ? (
          <Table head={["Reservation", "Guest", "Stay", "Value", "Received", "Balance"]}>
            {data.outstanding.map((b) => (
              <tr key={b.id}>
                <Td><Link className="font-medium text-palm underline-offset-4 hover:underline" href={`/admin/reservations/${b.id}`}>{b.reference}</Link></Td>
                <Td>{b.guest ?? "—"}</Td>
                <Td className="whitespace-nowrap">{formatShortDate(b.checkIn)} → {formatShortDate(b.checkOut)}</Td>
                <Td className="whitespace-nowrap">{formatMoney(b.valueMinor, b.currency)}</Td>
                <Td className="whitespace-nowrap">{formatMoney(Number(b.paidMinor), b.currency)}</Td>
                <Td className="font-medium whitespace-nowrap text-[#9b2c1f]">{formatMoney(Number(b.balanceMinor), b.currency)}</Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No outstanding balances.</Empty>
        )}
      </Card>
      <Card title="Recorded payments & refunds">
        {data.recent.length ? (
          <Table head={["Date", "Reservation", "Guest", "Type", "Method", "Amount", "Reference"]}>
            {data.recent.map((p) => (
              <tr key={p.id}>
                <Td className="whitespace-nowrap">{p.receivedOn}</Td>
                <Td><Link className="text-palm underline-offset-4 hover:underline" href={`/admin/reservations/${p.reservationId}`}>{p.bookingRef}</Link></Td>
                <Td>{p.guest ?? "—"}</Td>
                <Td>{p.kind === "refund" ? "Refund" : "Payment"}</Td>
                <Td>{PAYMENT_METHOD_LABEL[p.method as keyof typeof PAYMENT_METHOD_LABEL]}</Td>
                <Td className="whitespace-nowrap">{formatMoney(p.kind === "refund" ? -p.amountMinor : p.amountMinor, p.currency)}</Td>
                <Td>{p.reference ?? "—"}</Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No payments recorded yet.</Empty>
        )}
      </Card>
      <p className="mt-4 text-xs text-muted">No card payments are processed online. An online payment provider can be added later.</p>
    </>
  );
}
