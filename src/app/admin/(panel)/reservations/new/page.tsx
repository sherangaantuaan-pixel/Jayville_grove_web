import { requireMember } from "@/server/auth/admin";
import { manualReservationAction } from "@/actions/admin";
import { Card, Field, inputCls, Notice, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";
import { SOURCES, SOURCE_LABEL } from "@/lib/booking/status";

export const metadata = { title: "Add reservation" };

export default async function NewReservation({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requireMember(["owner", "manager"]);
  const sp = await searchParams;
  return (
    <>
      <PageHeader title="Add a reservation" description="For phone, walk-in, Airbnb or Booking.com bookings. Confirmed reservations are checked against the calendar first." back={{ href: "/admin/reservations", label: "Reservations" }} />
      <Notice notice={sp.notice} error={sp.error} />
      <form action={manualReservationAction} className="grid gap-4 lg:grid-cols-2">
        <Card title="Stay">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Check-in" name="checkIn"><input id="checkIn" type="date" name="checkIn" required className={inputCls} /></Field>
            <Field label="Check-out" name="checkOut"><input id="checkOut" type="date" name="checkOut" required className={inputCls} /></Field>
            <Field label="Adults" name="adults"><input id="adults" type="number" name="adults" min={1} defaultValue={2} className={inputCls} /></Field>
            <Field label="Children" name="children"><input id="children" type="number" name="children" min={0} defaultValue={0} className={inputCls} /></Field>
            <Field label="Booked via" name="source">
              <select id="source" name="source" defaultValue="manual" className={inputCls}>
                {SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
              </select>
            </Field>
            <Field label="Status" name="status">
              <select id="status" name="status" defaultValue="confirmed" className={inputCls}>
                <option value="confirmed">Confirmed (holds the dates)</option>
                <option value="pending">Pending (does not hold dates)</option>
              </select>
            </Field>
          </div>
        </Card>
        <Card title="Guest (optional for OTA bookings)">
          <div className="grid gap-3">
            <Field label="Full name" name="guestName"><input id="guestName" name="guestName" className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Email" name="guestEmail"><input id="guestEmail" type="email" name="guestEmail" className={inputCls} /></Field>
              <Field label="Phone" name="guestPhone"><input id="guestPhone" name="guestPhone" className={inputCls} /></Field>
            </div>
          </div>
        </Card>
        <Card title="Money (LKR)">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Booking value" name="total" hint="Total agreed with the guest / shown by the platform"><input id="total" name="total" inputMode="decimal" placeholder="e.g. 180,000" className={inputCls} /></Field>
            <Field label="OTA commission" name="commission" hint="If known"><input id="commission" name="commission" inputMode="decimal" className={inputCls} /></Field>
          </div>
        </Card>
        <Card title="Notes">
          <textarea name="notes" rows={4} aria-label="Internal notes" className={inputCls} placeholder="Internal notes (not shared with the guest)" />
        </Card>
        <div className="lg:col-span-2">
          <SubmitButton>Save reservation</SubmitButton>
        </div>
      </form>
    </>
  );
}
