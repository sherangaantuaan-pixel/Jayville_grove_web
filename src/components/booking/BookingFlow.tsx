"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import AvailabilityCalendar from "./AvailabilityCalendar";
import { checkStay, submitRequest, type RequestState, type StayCheck } from "@/actions/booking";
import { diffDays, formatLongDate } from "@/lib/booking/dates";
import { formatMoney } from "@/lib/booking/money";

type Calendar = {
  today: string;
  lastBookable: string;
  minNights: number;
  maxGuests: number | null;
  pricingConfigured: boolean;
  checkInTime: string | null;
  checkOutTime: string | null;
  unavailable: { start: string; end: string }[];
  externalCalendars: { verified: boolean; connected: number; total: number; stale: boolean };
};

function Stepper({ label, value, min, max, onChange, hint }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-palm/15 py-4">
      <div>
        <p className="text-ink">{label}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="flex h-11 w-11 items-center justify-center border border-palm/30 text-xl text-palm disabled:opacity-30" aria-label={`Fewer ${label.toLowerCase()}`}>
          −
        </button>
        <span className="w-6 text-center font-display text-2xl text-palm" aria-live="polite" aria-label={`${value} ${label.toLowerCase()}`}>
          {value}
        </span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="flex h-11 w-11 items-center justify-center border border-palm/30 text-xl text-palm disabled:opacity-30" aria-label={`More ${label.toLowerCase()}`}>
          +
        </button>
      </div>
    </div>
  );
}

export default function BookingFlow({ calendar, inquiryHref }: { calendar: Calendar; inquiryHref: string }) {
  const [checkIn, setCheckIn] = useState<string | null>(null);
  const [checkOut, setCheckOut] = useState<string | null>(null);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [result, setResult] = useState<StayCheck | null>(null);
  const [checking, startCheck] = useTransition();
  const [state, action, submitting] = useActionState<RequestState, FormData>(submitRequest, {});
  const [startedAt] = useState(() => Date.now());
  const detailsRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const maxGuests = calendar.maxGuests ?? 30;
  const nights = checkIn && checkOut ? diffDays(checkIn, checkOut) : 0;

  // Any change to the stay invalidates the previous check.
  const reset = () => setResult(null);

  const runCheck = () =>
    startCheck(async () => {
      if (!checkIn || !checkOut) return;
      const r = await checkStay({ checkIn, checkOut, adults, children });
      setResult(r);
      requestAnimationFrame(() => resultRef.current?.focus());
    });

  const available = result?.ok && result.available;
  const quote = result?.ok ? result.quote : null;

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
      {/* Step 1 — dates & guests */}
      <section className="lg:col-span-7" aria-labelledby="step-dates">
        <p className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">Step 1</p>
        <h2 id="step-dates" className="mt-2 font-display text-3xl text-palm md:text-4xl">Choose your dates</h2>
        <div className="mt-6 border border-palm/15 bg-ivory-50 p-4 sm:p-6">
          <AvailabilityCalendar
            today={calendar.today}
            lastBookable={calendar.lastBookable}
            unavailable={calendar.unavailable}
            checkIn={checkIn}
            checkOut={checkOut}
            onChange={(a, b) => {
              setCheckIn(a);
              setCheckOut(b);
              reset();
            }}
          />
        </div>
        <p className="mt-3 text-sm text-muted">
          {calendar.minNights > 1 ? `Minimum stay ${calendar.minNights} nights. ` : ""}
          {calendar.checkInTime ? `Check-in from ${calendar.checkInTime}. ` : ""}
          {calendar.checkOutTime ? `Check-out by ${calendar.checkOutTime}.` : ""}
        </p>
      </section>

      <aside className="lg:col-span-5" aria-label="Your stay">
        <div className="lg:sticky lg:top-28">
          <div className="border border-palm/15 bg-ivory-50 p-5 sm:p-7">
            <h2 className="font-display text-3xl text-palm">Your stay</h2>
            <dl className="mt-5 grid grid-cols-2 gap-px bg-palm/15">
              <div className="bg-ivory-50 py-3 pr-3">
                <dt className="font-label text-[0.7rem] tracking-[0.2em] text-gold-ink uppercase">Check-in</dt>
                <dd className="mt-1 text-ink">{checkIn ? formatLongDate(checkIn) : "—"}</dd>
              </div>
              <div className="bg-ivory-50 py-3 pl-4">
                <dt className="font-label text-[0.7rem] tracking-[0.2em] text-gold-ink uppercase">Check-out</dt>
                <dd className="mt-1 text-ink">{checkOut ? formatLongDate(checkOut) : "—"}</dd>
              </div>
            </dl>
            {nights > 0 && <p className="mt-2 text-sm text-muted">{nights} night{nights === 1 ? "" : "s"}</p>}
            <div className="mt-3">
              <Stepper label="Adults" value={adults} min={1} max={maxGuests} onChange={(v) => (setAdults(v), reset())} />
              <Stepper label="Children" value={children} min={0} max={Math.max(0, maxGuests - adults)} onChange={(v) => (setChildren(v), reset())} hint="Ages 0–12" />
            </div>
            <button type="button" onClick={runCheck} disabled={!checkIn || !checkOut || checking} className="btn btn-primary mt-6 w-full disabled:cursor-not-allowed disabled:opacity-50">
              {checking ? "Checking…" : "Check availability"}
            </button>

            {/* Step 2/3 — availability & estimate */}
            <div ref={resultRef} tabIndex={-1} aria-live="polite" className="outline-none">
              {result && !result.ok && (
                <div className="mt-5 border-l-2 border-[#9b2c1f] bg-[#9b2c1f]/5 px-4 py-3 text-sm text-[#8a2518]" role="alert">
                  {result.problems.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              )}
              {result?.ok && !result.available && (
                <div className="mt-5 border-l-2 border-[#9b2c1f] bg-[#9b2c1f]/5 px-4 py-3 text-sm text-[#8a2518]" role="alert">
                  Those dates are not available. Please choose different dates — or{" "}
                  <Link href={inquiryHref} className="underline">send an inquiry</Link> and we will suggest alternatives.
                </div>
              )}
              {available && quote && (
                <div className="mt-6">
                  <p className="flex items-center gap-2 font-medium text-palm">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-palm" /> These dates appear available
                  </p>
                  {quote.status === "priced" ? (
                    <div className="mt-4">
                      <p className="font-label text-[0.7rem] tracking-[0.2em] text-gold-ink uppercase">Estimated price</p>
                      <ul className="mt-2 divide-y divide-palm/10 text-sm">
                        {quote.lines.map((l) => (
                          <li key={l.label} className="flex justify-between gap-4 py-2">
                            <span className="text-muted">{l.label}</span>
                            <span className={l.amountMinor < 0 ? "text-palm" : "text-ink"}>{formatMoney(l.amountMinor, quote.currency)}</span>
                          </li>
                        ))}
                        <li className="flex justify-between gap-4 py-3 text-base font-medium text-palm">
                          <span>Estimated total</span>
                          <span>{formatMoney(quote.totalMinor, quote.currency)}</span>
                        </li>
                      </ul>
                      <p className="text-xs text-muted">An estimate only. Your final price is confirmed when we approve your request.</p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-muted">Rates for these dates are confirmed personally — request a quotation below and we will reply with the price.</p>
                  )}
                  <p className="mt-4 text-xs leading-relaxed text-muted">
                    {calendar.externalCalendars.verified
                      ? "Availability includes our Airbnb and Booking.com calendars, which update periodically — we confirm every request personally."
                      : "We confirm availability personally before accepting any request (our other booking calendars are checked by our team)."}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary mt-5 w-full"
                    onClick={() => detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  >
                    {quote.status === "priced" ? "Continue to request" : "Request a quotation"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Step 4/5 — guest details & request */}
      {available && checkIn && checkOut && (
        <section ref={detailsRef} className="scroll-mt-28 lg:col-span-7" aria-labelledby="step-details">
          <p className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">Step 2</p>
          <h2 id="step-details" className="mt-2 font-display text-3xl text-palm md:text-4xl">Your details</h2>
          <form action={action} className="mt-6 space-y-6" noValidate>
            <input type="hidden" name="checkIn" value={checkIn} />
            <input type="hidden" name="checkOut" value={checkOut} />
            <input type="hidden" name="adults" value={adults} />
            <input type="hidden" name="children" value={children} />
            <input type="hidden" name="startedAt" value={startedAt} />
            <div className="hidden" aria-hidden="true">
              <label>
                Leave this empty <input type="text" name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            {[
              { name: "fullName", label: "Full name", type: "text", auto: "name", required: true },
              { name: "email", label: "Email address", type: "email", auto: "email", required: true },
              { name: "phone", label: "Phone / WhatsApp (with country code)", type: "tel", auto: "tel", required: true, placeholder: "+44 7700 000000" },
              { name: "country", label: "Country of residence", type: "text", auto: "country-name" },
              { name: "arrivalTime", label: "Estimated arrival time", type: "text", placeholder: "e.g. around 3 pm" },
            ].map((f) => (
              <div key={f.name}>
                <label htmlFor={`b-${f.name}`} className="field-label">
                  {f.label} {f.required && <span className="text-gold-ink" aria-hidden="true">*</span>}
                </label>
                <input
                  id={`b-${f.name}`}
                  name={f.name}
                  type={f.type}
                  autoComplete={f.auto}
                  placeholder={f.placeholder}
                  required={f.required}
                  aria-required={f.required || undefined}
                  aria-invalid={state.errors?.[f.name] ? true : undefined}
                  aria-describedby={state.errors?.[f.name] ? `b-${f.name}-err` : undefined}
                  className="field"
                />
                {state.errors?.[f.name] && <p id={`b-${f.name}-err`} className="field-error">{state.errors[f.name]}</p>}
              </div>
            ))}
            <div>
              <label htmlFor="b-specialRequests" className="field-label">Special requirements</label>
              <textarea id="b-specialRequests" name="specialRequests" rows={3} className="field min-h-24" placeholder="Dietary needs, celebrations, accessibility…" />
            </div>
            <div>
              <label htmlFor="b-message" className="field-label">Anything else?</label>
              <textarea id="b-message" name="message" rows={3} className="field min-h-24" />
            </div>
            <div className="border border-palm/15 bg-sand/40 p-4 text-sm leading-relaxed text-muted">
              <p className="font-medium text-palm">How booking requests work</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>This is a request to book — it is <strong className="text-ink">not yet a confirmed reservation</strong>.</li>
                <li>We check availability personally and reply by email or WhatsApp. Nothing is charged online.</li>
                <li>Your details are used only to handle your stay and are never shared or sold.</li>
              </ul>
              <label className="mt-4 flex min-h-11 cursor-pointer items-start gap-3 text-ink">
                <input type="checkbox" name="acceptTerms" className="mt-1 h-5 w-5 accent-palm" required aria-invalid={state.errors?.acceptTerms ? true : undefined} />
                <span>I understand this is a request, not a confirmed booking.</span>
              </label>
              {state.errors?.acceptTerms && <p className="field-error">{state.errors.acceptTerms}</p>}
            </div>
            {state.message && (
              <p role="alert" className="border-l-2 border-[#9b2c1f] bg-[#9b2c1f]/5 px-4 py-3 text-[#8a2518]">
                {state.message}
              </p>
            )}
            <button type="submit" disabled={submitting} className="btn btn-primary w-full min-h-16! sm:w-auto">
              {submitting ? "Sending your request…" : "Send booking request"}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
