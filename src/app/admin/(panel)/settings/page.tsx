import { load } from "@/server/auth/admin";
import { getSettings } from "@/server/services/property";
import { listPricingRules, listTemplates } from "@/server/services/admin-config";
import { discountRuleAction, rateRuleAction, ruleDeleteAction, ruleToggleAction, settingsAction, templateAction } from "@/actions/admin";
import { Badge, Card, Field, inputCls, Notice, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";
import { bpToPercent, formatMoney, toDecimalString } from "@/lib/booking/money";

export const metadata = { title: "Property settings" };

const m = (v: number | null) => (v != null ? toDecimalString(v) : "");
const pct = (bp: number | null) => (bp ? (bp / 100).toString() : "");

export default async function Settings({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const { sess, data } = await load(["owner"], async (ctx) => ({
    s: await getSettings(ctx.tx, ctx.propertyId),
    rules: await listPricingRules(ctx),
    templates: await listTemplates(ctx),
  }));
  const { s, rules, templates } = data;
  const cur = sess.property.currency;
  return (
    <>
      <PageHeader title="Property settings" description={`${sess.property.name} · ${sess.property.timezone} · ${cur}. Changes apply to the website immediately.`} />
      <Notice notice={sp.notice} error={sp.error} />
      <form action={settingsAction} className="grid gap-4 lg:grid-cols-2">
        <Card title="Stays & booking rules">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Check-in from" name="checkInTime"><input id="checkInTime" type="time" name="checkInTime" defaultValue={s.checkInTime ?? ""} className={inputCls} /></Field>
            <Field label="Check-out by" name="checkOutTime"><input id="checkOutTime" type="time" name="checkOutTime" defaultValue={s.checkOutTime ?? ""} className={inputCls} /></Field>
            <Field label="Minimum nights" name="minNights"><input id="minNights" type="number" min={1} name="minNights" defaultValue={s.minNights} className={inputCls} /></Field>
            <Field label="Maximum nights (online)" name="maxNights"><input id="maxNights" type="number" min={1} name="maxNights" defaultValue={s.maxNights} className={inputCls} /></Field>
            <Field label="Maximum guests" name="maxGuests" hint="Leave empty if not confirmed"><input id="maxGuests" type="number" min={1} name="maxGuests" defaultValue={s.maxGuests ?? ""} className={inputCls} /></Field>
            <Field label="Turnaround days between stays" name="turnaroundDays" hint="0 = same-day check-out/check-in allowed"><input id="turnaroundDays" type="number" min={0} max={14} name="turnaroundDays" defaultValue={s.turnaroundDays} className={inputCls} /></Field>
            <Field label="Accept requests up to (days ahead)" name="bookingWindowDays"><input id="bookingWindowDays" type="number" min={30} max={1095} name="bookingWindowDays" defaultValue={s.bookingWindowDays} className={inputCls} /></Field>
            <Field label="Calendar out-of-date after (hours)" name="syncStaleHours"><input id="syncStaleHours" type="number" min={1} max={168} name="syncStaleHours" defaultValue={s.syncStaleHours} className={inputCls} /></Field>
          </div>
          <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="bookingEnabled" defaultChecked={s.bookingEnabled} className="h-5 w-5 accent-palm" /> Accept online booking requests
          </label>
        </Card>
        <Card title={`Pricing (${cur}) — leave the base rate empty to show “Request a quotation”`}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Base nightly rate" name="baseRate"><input id="baseRate" name="baseRate" inputMode="decimal" defaultValue={m(s.baseRateMinor)} className={inputCls} /></Field>
            <Field label="Weekend nightly rate" name="weekendRate" hint="Friday & Saturday nights"><input id="weekendRate" name="weekendRate" inputMode="decimal" defaultValue={m(s.weekendRateMinor)} className={inputCls} /></Field>
            <Field label="Cleaning fee (per stay)" name="cleaningFee"><input id="cleaningFee" name="cleaningFee" inputMode="decimal" defaultValue={m(s.cleaningFeeMinor)} className={inputCls} /></Field>
            <Field label="Deposit (% for reference)" name="deposit"><input id="deposit" name="deposit" inputMode="decimal" defaultValue={pct(s.depositBp)} className={inputCls} /></Field>
            <Field label="Extra guest fee from guest no." name="extraGuestThreshold" hint="e.g. 8 = fee for the 9th guest onward"><input id="extraGuestThreshold" type="number" min={1} name="extraGuestThreshold" defaultValue={s.extraGuestThreshold ?? ""} className={inputCls} /></Field>
            <Field label="Extra guest fee (per night)" name="extraGuestFee"><input id="extraGuestFee" name="extraGuestFee" inputMode="decimal" defaultValue={m(s.extraGuestFeeMinor)} className={inputCls} /></Field>
            <Field label="Service charge %" name="serviceCharge"><input id="serviceCharge" name="serviceCharge" inputMode="decimal" defaultValue={pct(s.serviceChargeBp)} className={inputCls} /></Field>
            <Field label="Taxes %" name="tax" hint="Only if you charge tax; check local requirements"><input id="tax" name="tax" inputMode="decimal" defaultValue={pct(s.taxBp)} className={inputCls} /></Field>
          </div>
        </Card>
        <Card title="Contact">
          <div className="grid gap-3">
            <Field label="Booking notification email" name="notificationEmail"><input id="notificationEmail" type="email" name="notificationEmail" defaultValue={s.notificationEmail ?? ""} className={inputCls} /></Field>
            <Field label="WhatsApp number (international, digits only)" name="whatsappNumber" hint="e.g. 94771234567 — used for guest WhatsApp links. Leave empty until verified."><input id="whatsappNumber" name="whatsappNumber" inputMode="tel" defaultValue={s.whatsappNumber ?? ""} className={inputCls} /></Field>
          </div>
        </Card>
        <Card title="House rules (internal reference)">
          <textarea name="houseRules" rows={6} aria-label="House rules" defaultValue={s.houseRules ?? ""} className={inputCls} placeholder="Confirmed house rules you share with guests" />
        </Card>
        <div className="lg:col-span-2"><SubmitButton>Save settings</SubmitButton></div>
      </form>

      <section id="pricing" className="mt-8 scroll-mt-20">
        <h2 className="mb-3 font-display text-2xl text-palm">Seasonal rates & discounts</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title="Active rules" className="lg:col-span-3">
            {rules.length ? (
              <ul className="divide-y divide-palm/8 text-sm">
                {rules.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <strong>{r.name}</strong>{" "}
                      {r.kind === "rate"
                        ? `· ${r.startDate} → ${r.endDate} · ${formatMoney(r.nightlyRateMinor, cur)}/night${r.weekendRateMinor ? ` (weekend ${formatMoney(r.weekendRateMinor, cur)})` : ""}${r.minNights ? ` · min ${r.minNights} nights` : ""} · priority ${r.priority}`
                        : `· ${bpToPercent(r.discountBp ?? 0)} off stays of ${r.minNights}+ nights`}{" "}
                      {!r.active && <Badge>Paused</Badge>}
                    </span>
                    <span className="flex gap-1">
                      <form action={ruleToggleAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={r.active ? "0" : "1"} /><SubmitButton variant="ghost">{r.active ? "Pause" : "Resume"}</SubmitButton></form>
                      <form action={ruleDeleteAction}><input type="hidden" name="id" value={r.id} /><SubmitButton variant="ghost" confirm="Delete this rule?">Delete</SubmitButton></form>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No seasonal rates yet. The base and weekend rates apply to every night.</p>
            )}
          </Card>
          <Card title="Add a seasonal / holiday rate" className="lg:col-span-2">
            <form action={rateRuleAction} className="grid grid-cols-2 gap-2 md:grid-cols-4 md:items-end">
              <div className="col-span-2"><Field label="Name" name="rname"><input id="rname" name="name" required className={inputCls} placeholder="e.g. Christmas & New Year" /></Field></div>
              <Field label="First night" name="rs"><input id="rs" type="date" name="startDate" required className={inputCls} /></Field>
              <Field label="Ends (exclusive)" name="re"><input id="re" type="date" name="endDate" required className={inputCls} /></Field>
              <Field label="Nightly rate" name="nr"><input id="nr" name="nightlyRate" inputMode="decimal" required className={inputCls} /></Field>
              <Field label="Weekend rate" name="wr"><input id="wr" name="weekendRate" inputMode="decimal" className={inputCls} /></Field>
              <Field label="Minimum nights" name="mn"><input id="mn" type="number" min={1} name="minNights" className={inputCls} /></Field>
              <Field label="Priority" name="pr" hint="Higher wins when seasons overlap"><input id="pr" type="number" name="priority" defaultValue={10} className={inputCls} /></Field>
              <SubmitButton>Add rate</SubmitButton>
            </form>
          </Card>
          <Card title="Add a length-of-stay discount">
            <form action={discountRuleAction} className="space-y-2">
              <Field label="Name" name="dn"><input id="dn" name="name" required className={inputCls} defaultValue="Weekly stay discount" /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="From (nights)" name="dm"><input id="dm" type="number" min={2} name="minNights" defaultValue={7} className={inputCls} /></Field>
                <Field label="Discount %" name="dp"><input id="dp" name="percent" inputMode="decimal" required className={inputCls} /></Field>
              </div>
              <SubmitButton>Add discount</SubmitButton>
            </form>
          </Card>
        </div>
      </section>

      <section id="templates" className="mt-8 scroll-mt-20">
        <h2 className="mb-1 font-display text-2xl text-palm">Guest message templates</h2>
        <p className="mb-3 text-sm text-muted">
          Placeholders: {"{{guest_name}} {{reference}} {{check_in}} {{check_out}} {{check_in_time}} {{check_out_time}} {{total}} {{property_name}}"}. Drafts are always reviewed before sending.
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          {templates.map((t) => (
            <details key={t.id} className="rounded-sm border border-palm/12 bg-white/70 p-4">
              <summary className="min-h-10 cursor-pointer py-2 font-medium text-palm">{t.name}</summary>
              <form action={templateAction} className="mt-2 space-y-2">
                <input type="hidden" name="id" value={t.id} />
                <input name="subject" defaultValue={t.subject} aria-label="Subject" className={inputCls} />
                <textarea name="body" defaultValue={t.body} rows={9} aria-label="Message" className={`${inputCls} font-mono text-[0.85rem]`} />
                <SubmitButton variant="outline">Save template</SubmitButton>
              </form>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
