import Link from "next/link";
import { load } from "@/server/auth/admin";
import { getReservationDetail } from "@/server/services/queries";
import { changeDatesAction, financialsAction, markSentAction, paymentAction, sendMessageAction, transitionAction, deletePaymentAction } from "@/actions/admin";
import { Badge, Card, Field, inputCls, Notice, PageHeader, SourceTag, StatusBadge } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";
import { formatMoney, toDecimalString } from "@/lib/booking/money";
import { formatLongDate, todayIn } from "@/lib/booking/dates";
import { STATUS_LABEL, TRANSITIONS, type ReservationStatus } from "@/lib/booking/status";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/server/services/finance";
import type { Quote } from "@/lib/booking/pricing";

export const metadata = { title: "Reservation" };

const ACTION_LABEL: Partial<Record<ReservationStatus, { label: string; variant: "primary" | "outline" | "danger"; confirm?: string }>> = {
  confirmed: { label: "Confirm booking", variant: "primary", confirm: "Confirm this booking? The dates will be blocked immediately." },
  awaiting_payment: { label: "Approve — await payment", variant: "outline", confirm: "Approve and hold these dates pending payment?" },
  checked_in: { label: "Mark checked in", variant: "primary" },
  checked_out: { label: "Mark checked out", variant: "primary" },
  rejected: { label: "Decline request", variant: "danger", confirm: "Decline this request? The guest is not notified until you send the draft message." },
  cancelled: { label: "Cancel reservation", variant: "danger", confirm: "Cancel this reservation? Its dates will become available again." },
};

export default async function ReservationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { data: r } = await load(["owner", "manager"], (ctx) => getReservationDetail(ctx, id));
  const next = TRANSITIONS[r.status];
  const name = r.guestName ?? r.contact?.fullName ?? null;
  const email = r.guestEmail ?? r.contact?.email ?? null;
  const phone = r.guestPhone ?? r.contact?.phone ?? null;
  const quote = r.priceBreakdown as Quote | null;
  const back = `/admin/reservations/${r.id}`;
  const wa = phone ? phone.replace(/\D/g, "") : null;

  return (
    <>
      <PageHeader
        title={`${r.reference}${name ? ` · ${name}` : ""}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={r.status} /> <SourceTag source={r.source} /> · {formatLongDate(r.checkIn)} → {formatLongDate(r.checkOut)} · {r.nights} night{r.nights === 1 ? "" : "s"} ·{" "}
            {r.adults} adult{r.adults === 1 ? "" : "s"}{r.children ? `, ${r.children} children` : ""}
          </span>
        }
        back={{ href: "/admin/reservations", label: "Reservations" }}
      />
      <Notice notice={sp.notice} error={sp.error} />

      {next.length > 0 && (
        <Card title="Next step" className="mb-4">
          {r.status === "pending" && (
            <p className="mb-3 text-sm text-muted">
              Approving re-checks availability (direct bookings, blocks and imported calendars) under a lock, then holds the dates. Check Airbnb/Booking.com if their calendars are not connected or are out of date.
            </p>
          )}
          <form action={transitionAction} className="flex flex-col gap-3 md:flex-row md:items-end">
            <input type="hidden" name="id" value={r.id} />
            <Field label="Note (optional, kept in history)" name="note">
              <input id="note" name="note" className={`${inputCls} md:w-80`} placeholder={r.status === "pending" ? "e.g. Deposit agreed by WhatsApp" : ""} />
            </Field>
            <div className="flex flex-wrap gap-2">
              {next.map((to) => {
                const a = ACTION_LABEL[to];
                return (
                  <SubmitButton key={to} name="to" value={to} variant={a?.variant ?? "outline"} confirm={a?.confirm}>
                    {a?.label ?? STATUS_LABEL[to]}
                  </SubmitButton>
                );
              })}
            </div>
          </form>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Guest">
            {name || email || phone ? (
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-muted">Name</dt><dd>{r.guestId ? <Link className="text-palm underline" href={`/admin/guests/${r.guestId}`}>{name}</Link> : name ?? "—"}</dd></div>
                <div><dt className="text-xs text-muted">Email</dt><dd>{email ? <a className="text-palm underline" href={`mailto:${email}`}>{email}</a> : "—"}</dd></div>
                <div><dt className="text-xs text-muted">Phone</dt><dd>{phone ?? "—"} {wa && <a className="ml-2 text-palm underline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}`}>WhatsApp</a>}</dd></div>
                <div><dt className="text-xs text-muted">Country</dt><dd>{r.contact?.country ?? "—"}</dd></div>
                {r.arrivalTime && <div><dt className="text-xs text-muted">Arrival time</dt><dd>{r.arrivalTime}</dd></div>}
              </dl>
            ) : (
              <p className="text-sm text-muted">No guest details recorded (typical for bookings imported from another platform).</p>
            )}
            {(r.specialRequests || r.message) && (
              <div className="mt-3 space-y-2 border-t border-palm/10 pt-3 text-sm">
                {r.specialRequests && <p><span className="text-xs text-muted">Special requirements: </span>{r.specialRequests}</p>}
                {r.message && <p><span className="text-xs text-muted">Message: </span>{r.message}</p>}
              </div>
            )}
          </Card>

          <Card title="Payments">
            <dl className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted">Booking value</dt><dd className="font-medium">{formatMoney(r.balance.valueMinor, r.currency)}</dd></div>
              <div><dt className="text-xs text-muted">Received</dt><dd>{formatMoney(r.balance.paidMinor, r.currency)}</dd></div>
              <div><dt className="text-xs text-muted">Refunded</dt><dd>{formatMoney(r.balance.refundedMinor, r.currency)}</dd></div>
              <div><dt className="text-xs text-muted">Balance due</dt><dd className={`font-medium ${r.balance.balanceMinor && r.balance.balanceMinor > 0 ? "text-[#9b2c1f]" : "text-palm"}`}>{formatMoney(r.balance.balanceMinor, r.currency)}</dd></div>
            </dl>
            {r.payments.length > 0 && (
              <ul className="mb-4 divide-y divide-palm/8 text-sm">
                {r.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <Badge tone={p.kind === "refund" ? "failed" : "sent"}>{p.kind === "refund" ? "Refund" : "Payment"}</Badge>{" "}
                      {formatMoney(p.kind === "refund" ? -p.amountMinor : p.amountMinor, p.currency)} · {PAYMENT_METHOD_LABEL[p.method as keyof typeof PAYMENT_METHOD_LABEL]} · {p.receivedOn}
                      {p.reference && <span className="text-muted"> · Ref {p.reference}</span>}
                    </span>
                    <form action={deletePaymentAction}>
                      <input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={back} />
                      <SubmitButton variant="ghost" confirm="Remove this payment entry? (Owner only)">Remove</SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <form action={paymentAction} className="grid grid-cols-2 gap-2 md:grid-cols-6 md:items-end">
              <input type="hidden" name="reservationId" value={r.id} /><input type="hidden" name="back" value={back} />
              <Field label="Type" name="kind"><select id="kind" name="kind" className={inputCls}><option value="payment">Payment</option><option value="refund">Refund</option></select></Field>
              <Field label={`Amount (${r.currency})`} name="amount"><input id="amount" name="amount" inputMode="decimal" required className={inputCls} /></Field>
              <Field label="Method" name="method"><select id="method" name="method" className={inputCls}>{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>)}</select></Field>
              <Field label="Date" name="receivedOn"><input id="receivedOn" type="date" name="receivedOn" defaultValue={todayIn()} required className={inputCls} /></Field>
              <Field label="Reference" name="reference"><input id="reference" name="reference" className={inputCls} /></Field>
              <SubmitButton>Record</SubmitButton>
            </form>
            <p className="mt-2 text-xs text-muted">Only record money that has actually been received and verified. Payment status is separate from booking status.</p>
          </Card>

          <Card title="Guest messages (sent only after you review)">
            {r.messages.length ? (
              <ul className="space-y-4">
                {r.messages.map((m) => (
                  <li key={m.id} className="rounded-sm border border-palm/12 bg-ivory-50 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted">{m.kind.replace(/_/g, " ")} · to {m.recipient ?? "no email on file"}</span>
                      <Badge tone={m.status}>{m.status}</Badge>
                    </div>
                    {m.status === "sent" ? (
                      <p className="text-sm"><strong>{m.subject}</strong> — sent {m.sentAt?.slice(0, 16).replace("T", " ")}</p>
                    ) : (
                      <form action={sendMessageAction} className="space-y-2">
                        <input type="hidden" name="id" value={m.id} /><input type="hidden" name="back" value={back} />
                        <input name="subject" defaultValue={m.subject} aria-label="Subject" className={inputCls} />
                        <textarea name="body" defaultValue={m.body} rows={8} aria-label="Message" className={`${inputCls} font-mono text-[0.85rem]`} />
                        {m.error && <p className="text-xs text-[#8a2518]">{m.error}</p>}
                        <div className="flex flex-wrap gap-2">
                          <SubmitButton confirm="Send this email to the guest now?">Send email</SubmitButton>
                          {m.recipient && (
                            <a className="inline-flex min-h-11 items-center rounded-sm border border-palm/35 px-4 text-sm text-palm" href={`mailto:${m.recipient}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`}>
                              Open in email app
                            </a>
                          )}
                          {wa && (
                            <a className="inline-flex min-h-11 items-center rounded-sm border border-palm/35 px-4 text-sm text-palm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(m.body)}`}>
                              Open in WhatsApp
                            </a>
                          )}
                        </div>
                      </form>
                    )}
                    {m.status !== "sent" && (
                      <form action={markSentAction} className="mt-2">
                        <input type="hidden" name="id" value={m.id} /><input type="hidden" name="back" value={back} />
                        <SubmitButton variant="ghost">I sent it myself — mark as sent</SubmitButton>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Drafts appear here when you approve, decline or request payment. Edit templates in Property Settings.</p>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Booking value">
            {quote && "lines" in quote && quote.status === "priced" && (
              <div className="mb-3 text-xs text-muted">
                <p className="mb-1">Estimate shown to the guest:</p>
                <ul>{quote.lines.map((l) => <li key={l.label} className="flex justify-between"><span>{l.label}</span><span>{formatMoney(l.amountMinor, r.currency)}</span></li>)}</ul>
              </div>
            )}
            <form action={financialsAction} className="space-y-2">
              <input type="hidden" name="id" value={r.id} />
              <Field label="Agreed total" name="total" hint={r.quotedTotalMinor != null && r.totalMinor == null ? `Website estimate: ${formatMoney(r.quotedTotalMinor, r.currency)}` : undefined}>
                <input id="total" name="total" inputMode="decimal" defaultValue={r.totalMinor != null ? toDecimalString(r.totalMinor) : ""} className={inputCls} />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="OTA commission" name="commission"><input id="commission" name="commission" inputMode="decimal" defaultValue={r.commissionMinor != null ? toDecimalString(r.commissionMinor) : ""} className={inputCls} /></Field>
                <Field label="Discount" name="discount"><input id="discount" name="discount" inputMode="decimal" defaultValue={r.discountMinor != null ? toDecimalString(r.discountMinor) : ""} className={inputCls} /></Field>
              </div>
              <Field label="Internal notes" name="notes"><textarea id="notes" name="notes" rows={3} defaultValue={r.internalNotes ?? ""} className={inputCls} /></Field>
              <SubmitButton variant="outline">Save</SubmitButton>
            </form>
          </Card>

          {!["cancelled", "rejected", "checked_out"].includes(r.status) && (
            <Card title="Change dates">
              <form action={changeDatesAction} className="space-y-2">
                <input type="hidden" name="id" value={r.id} />
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Check-in" name="ci"><input id="ci" type="date" name="checkIn" defaultValue={r.checkIn} className={inputCls} /></Field>
                  <Field label="Check-out" name="co"><input id="co" type="date" name="checkOut" defaultValue={r.checkOut} className={inputCls} /></Field>
                </div>
                <input name="note" aria-label="Reason" placeholder="Reason (optional)" className={inputCls} />
                <SubmitButton variant="outline">Move stay</SubmitButton>
              </form>
            </Card>
          )}

          <Card title="Housekeeping">
            {r.tasks.length ? (
              <ul className="space-y-1 text-sm">{r.tasks.map((t) => <li key={t.id} className="flex justify-between gap-2"><Link href="/admin/housekeeping" className="text-palm underline-offset-4 hover:underline">{t.title.split(" · ")[0]}</Link><span className="text-xs text-muted">{t.dueDate} · {t.status}</span></li>)}</ul>
            ) : (
              <p className="text-sm text-muted">Created automatically when the booking is confirmed.</p>
            )}
          </Card>

          <Card title="History">
            <ol className="space-y-2 text-sm">
              {r.history.map((h, i) => (
                <li key={i} className="border-l-2 border-gold/50 pl-3">
                  <p>{h.fromStatus ? `${STATUS_LABEL[h.fromStatus as ReservationStatus]} → ` : ""}{STATUS_LABEL[h.toStatus as ReservationStatus]}</p>
                  <p className="text-xs text-muted">{h.createdAt.slice(0, 16).replace("T", " ")} · {h.who ?? "Website / system"}</p>
                  {h.note && <p className="text-xs text-muted">{h.note}</p>}
                </li>
              ))}
            </ol>
            {r.approvedAt && <p className="mt-3 text-xs text-muted">Approved by {r.approverName ?? "—"} on {r.approvedAt.slice(0, 16).replace("T", " ")}</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
