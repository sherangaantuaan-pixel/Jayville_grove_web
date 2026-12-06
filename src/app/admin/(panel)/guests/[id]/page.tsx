import Link from "next/link";
import { load } from "@/server/auth/admin";
import { getGuest } from "@/server/services/queries";
import { guestAction } from "@/actions/admin";
import { Card, Field, inputCls, Notice, PageHeader, SourceTag, StatusBadge } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";
import { formatMoney } from "@/lib/booking/money";
import { formatShortDate } from "@/lib/booking/dates";

export const metadata = { title: "Guest" };

export default async function GuestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { data: g } = await load(["owner", "manager"], (ctx) => getGuest(ctx, id));
  return (
    <>
      <PageHeader title={g.fullName} description={`Guest since ${g.createdAt.slice(0, 10)}`} back={{ href: "/admin/guests", label: "Guests" }} />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Stays" className="lg:col-span-2">
          {g.reservations.length ? (
            <ul className="divide-y divide-palm/8 text-sm">
              {g.reservations.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    <Link href={`/admin/reservations/${r.id}`} className="font-medium text-palm underline-offset-4 hover:underline">{r.reference}</Link>{" "}
                    · {formatShortDate(r.checkIn)} → {formatShortDate(r.checkOut)} · {r.adults + r.children} guests · <SourceTag source={r.source} />
                    {r.specialRequests && <span className="block text-xs text-muted">Requests: {r.specialRequests}</span>}
                  </span>
                  <span className="flex items-center gap-2">{r.valueMinor != null && <span className="text-muted">{formatMoney(r.valueMinor, r.currency)}</span>}<StatusBadge status={r.status} /></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No reservations yet.</p>
          )}
        </Card>
        <Card title="Details & private notes">
          <form action={guestAction} className="space-y-2">
            <input type="hidden" name="id" value={g.id} />
            <Field label="Full name" name="fullName"><input id="fullName" name="fullName" defaultValue={g.fullName} required className={inputCls} /></Field>
            <Field label="Email" name="email"><input id="email" type="email" name="email" defaultValue={g.email ?? ""} className={inputCls} /></Field>
            <Field label="Phone" name="phone"><input id="phone" name="phone" defaultValue={g.phone ?? ""} className={inputCls} /></Field>
            <Field label="Country" name="country"><input id="country" name="country" defaultValue={g.country ?? ""} className={inputCls} /></Field>
            <Field label="Internal notes" name="notes" hint="Preferences, past feedback — never shown to the guest."><textarea id="notes" name="notes" rows={5} defaultValue={g.notes ?? ""} className={inputCls} /></Field>
            <SubmitButton variant="outline">Save</SubmitButton>
          </form>
        </Card>
      </div>
    </>
  );
}
