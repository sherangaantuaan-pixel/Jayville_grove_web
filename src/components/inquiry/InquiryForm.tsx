"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { site } from "@/config/site";
import { isActivityId } from "@/data/experiences";
import {
  addDaysISO,
  buildEmailHandoff,
  buildInquiryMessage,
  buildWhatsAppUrl,
  nights,
  todayISO,
  validateInquiry,
  type InquiryData,
  type InquiryErrors,
} from "@/lib/inquiry";
import { inquiryStore, useInquiry } from "@/lib/inquiry-store";
import { countryNames } from "@/lib/countries";
import { whatsappLines } from "@/lib/whatsapp";
import ExperienceMultiSelect from "./ExperienceMultiSelect";

type Status =
  | { kind: "idle" }
  | { kind: "invalid"; count: number }
  | { kind: "whatsapp"; url: string; role: string }
  | { kind: "email"; truncated: boolean };

const noopSubscribe = () => () => {};
const ORDER: (keyof InquiryData)[] = ["fullName", "country", "phone", "email", "checkIn", "checkOut", "guests", "lookingFor", "additional"];

export default function InquiryForm() {
  const data = useInquiry();
  const today = useSyncExternalStore(noopSubscribe, () => todayISO(), () => "");
  const [touched, setTouched] = useState<Partial<Record<keyof InquiryData, boolean>>>({});
  const [showAll, setShowAll] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");
  const statusRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Preselect an experience passed as ?add=… (from an experience's inquiry button or a shared link).
  useEffect(() => {
    const url = new URL(window.location.href);
    const add = url.searchParams.get("add");
    if (add) {
      add.split(",").forEach((a) => isActivityId(a) && inquiryStore.addActivity(a));
      url.searchParams.delete("add");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, []);

  const errors: InquiryErrors = useMemo(() => validateInquiry(data, today || undefined), [data, today]);
  const isValid = Object.keys(errors).length === 0;
  const message = useMemo(() => buildInquiryMessage(data, site.name), [data]);
  const waOptions = useMemo(() => whatsappLines.map((w) => ({ ...w, url: buildWhatsAppUrl(w.number, message) })), [message]);
  const email = useMemo(() => buildEmailHandoff(site.contact.email, message), [message]);
  const stayNights = nights(data.checkIn, data.checkOut);

  const set = (field: keyof InquiryData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    inquiryStore.update({ [field]: e.target.value } as Partial<InquiryData>);
    if (status.kind !== "idle") setStatus({ kind: "idle" });
  };
  const blur = (field: keyof InquiryData) => () => setTouched((t) => ({ ...t, [field]: true }));
  const err = (field: keyof InquiryData) => ((showAll || touched[field]) && errors[field] ? errors[field] : undefined);

  const revealErrors = () => {
    setShowAll(true);
    setStatus({ kind: "invalid", count: Object.keys(errors).length });
    const first = ORDER.find((f) => errors[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  };

  useEffect(() => {
    if (status.kind === "whatsapp" || status.kind === "email") statusRef.current?.focus();
  }, [status]);

  const fieldProps = (field: keyof InquiryData) => {
    const e = err(field);
    return {
      id: `f-${field}`,
      name: field,
      value: data[field] as string,
      onChange: set(field),
      onBlur: blur(field),
      "aria-invalid": e ? (true as const) : undefined,
      "aria-describedby": e ? `f-${field}-error` : undefined,
      className: "field",
    };
  };
  const fieldError = (field: keyof InquiryData) => {
    const e = err(field);
    return e ? (
      <p id={`f-${field}-error`} className="field-error">
        {e}
      </p>
    ) : null;
  };

  return (
    <form
      ref={formRef}
      id="inquiry-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!isValid) revealErrors();
      }}
      className="scroll-mt-28"
      aria-describedby="form-required-note"
    >
      <p id="form-required-note" className="text-sm text-muted">
        Fields marked <span aria-hidden="true" className="text-gold-ink">*</span>
        <span className="sr-only">with an asterisk</span> are required. Nothing is sent until you choose WhatsApp or email and
        press send in that app.
      </p>

      {/* Personal details */}
      <fieldset className="mt-10">
        <legend className="font-display text-3xl text-palm">Your details</legend>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="f-fullName" className="field-label">
              Full name <span className="text-gold-ink" aria-hidden="true">*</span>
            </label>
            <input {...fieldProps("fullName")} type="text" autoComplete="name" required aria-required="true" />
            {fieldError("fullName")}
          </div>
          <div>
            <label htmlFor="f-country" className="field-label">
              Country of residence
            </label>
            <input {...fieldProps("country")} type="text" autoComplete="country-name" list="country-list" />
            <datalist id="country-list">
              {countryNames().map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="f-phone" className="field-label">
              WhatsApp / contact number <span className="text-gold-ink" aria-hidden="true">*</span>
            </label>
            <input
              {...fieldProps("phone")}
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="+44 7700 000000"
              required
              aria-required="true"
              aria-describedby={err("phone") ? "f-phone-error" : "f-phone-hint"}
            />
            {err("phone") ? fieldError("phone") : <p id="f-phone-hint" className="field-hint">Please include your country code.</p>}
          </div>
          <div className="md:col-span-2">
            <label htmlFor="f-email" className="field-label">
              Email address <span className="text-gold-ink" aria-hidden="true">*</span>
            </label>
            <input {...fieldProps("email")} type="email" autoComplete="email" inputMode="email" required aria-required="true" />
            {fieldError("email")}
          </div>
        </div>
      </fieldset>

      {/* Stay */}
      <fieldset className="mt-14">
        <legend className="font-display text-3xl text-palm">Your stay</legend>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="f-checkIn" className="field-label">
              Check-in
            </label>
            <input {...fieldProps("checkIn")} type="date" min={today || undefined} />
            {fieldError("checkIn")}
          </div>
          <div>
            <label htmlFor="f-checkOut" className="field-label">
              Check-out
            </label>
            <input
              {...fieldProps("checkOut")}
              type="date"
              min={data.checkIn ? addDaysISO(data.checkIn, 1) : today ? addDaysISO(today, 1) : undefined}
            />
            {fieldError("checkOut")}
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="f-guests" className="field-label">
              Number of guests
            </label>
            <input {...fieldProps("guests")} type="number" inputMode="numeric" min={1} max={50} step={1} />
            {fieldError("guests")}
          </div>
        </div>
        {stayNights && !errors.checkOut && (
          <p className="mt-3 text-sm text-muted" aria-live="polite">
            {stayNights} night{stayNights === 1 ? "" : "s"}
          </p>
        )}
        <div className="mt-6">
          <label htmlFor="f-lookingFor" className="field-label">
            What are you looking for?
          </label>
          <textarea
            {...fieldProps("lookingFor")}
            rows={3}
            placeholder="A quiet family holiday, a celebration, a wellness retreat…"
            className="field min-h-28 resize-y"
          />
          {fieldError("lookingFor")}
        </div>
      </fieldset>

      {/* Experiences */}
      <fieldset className="mt-14">
        <legend className="font-display text-3xl text-palm">Experiences</legend>
        <div className="mt-6">
          <ExperienceMultiSelect
            value={data.activities}
            onChange={(next) => {
              inquiryStore.setActivities(next);
              if (status.kind !== "idle") setStatus({ kind: "idle" });
            }}
          />
        </div>
      </fieldset>

      {/* Additional */}
      <fieldset className="mt-14">
        <legend className="font-display text-3xl text-palm">Anything else?</legend>
        <div className="mt-6">
          <label htmlFor="f-additional" className="field-label">
            Additional requests or questions
          </label>
          <textarea
            {...fieldProps("additional")}
            rows={4}
            className="field min-h-32 resize-y"
            aria-describedby={err("additional") ? "f-additional-error" : "f-additional-hint"}
          />
          {err("additional") ? (
            fieldError("additional")
          ) : (
            <p id="f-additional-hint" className="field-hint">
              For example: airport transport, a special occasion, family needs or dietary preferences. These are questions for us
              to answer, not guaranteed services.
            </p>
          )}
        </div>
      </fieldset>

      {/* Handoff */}
      <section className="mt-16 border-t border-gold/50 pt-10" aria-labelledby="send-title">
        <h2 id="send-title" className="font-display text-3xl text-palm md:text-4xl">
          How would you like to continue?
        </h2>
        <p className="mt-3 max-w-2xl text-muted">
          Choose either option — both carry everything you have entered, so there is nothing to retype. Your message opens ready to
          review; it is only sent when you press send.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {/* WhatsApp — one button per number */}
          <div className="flex flex-col gap-3">
            {waOptions.length ? (
              waOptions.map((w) =>
                isValid ? (
                  <a
                    key={w.number}
                    href={w.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary w-full min-h-16! flex-col gap-1! py-3!"
                    onClick={() => {
                      setCopied("idle");
                      setStatus({ kind: "whatsapp", url: w.url, role: w.role });
                    }}
                  >
                    <span className="inline-flex items-center gap-3">
                      <WhatsAppIcon /> WhatsApp · {w.role}
                    </span>
                    <span className="text-[0.7rem] tracking-[0.12em] opacity-80">
                      {w.display} · {w.country}
                    </span>
                    <span className="sr-only"> (opens WhatsApp in a new tab)</span>
                  </a>
                ) : (
                  <button key={w.number} type="button" className="btn btn-primary w-full min-h-16! flex-col gap-1! py-3!" onClick={revealErrors}>
                    <span className="inline-flex items-center gap-3">
                      <WhatsAppIcon /> WhatsApp · {w.role}
                    </span>
                    <span className="text-[0.7rem] tracking-[0.12em] opacity-80">
                      {w.display} · {w.country}
                    </span>
                  </button>
                ),
              )
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-primary w-full min-h-16!"
                  aria-disabled="true"
                  aria-describedby="wa-unavailable"
                  onClick={(e) => e.preventDefault()}
                >
                  <WhatsAppIcon /> Continue via WhatsApp
                </button>
                <p id="wa-unavailable" className="mt-3 text-sm text-muted">
                  WhatsApp inquiries are not available just yet. Please continue via email — we will reply as soon as we can.
                </p>
              </>
            )}
            {waOptions.length > 1 && (
              <p className="text-sm text-muted">Message whichever suits you — our founder or our manager on site in Sri Lanka.</p>
            )}
          </div>

          {/* Email */}
          <div className="flex flex-col">
            {isValid ? (
              <a
                href={email.url}
                className="btn btn-primary w-full min-h-16!"
                onClick={() => {
                  setCopied("idle");
                  if (email.truncated) void copy();
                  setStatus({ kind: "email", truncated: email.truncated });
                }}
              >
                <MailIcon /> Continue via Email
              </a>
            ) : (
              <button type="button" className="btn btn-primary w-full min-h-16!" onClick={revealErrors}>
                <MailIcon /> Continue via Email
              </button>
            )}
            <p className="mt-3 text-sm text-muted">
              Opens your email app addressed to{" "}
              <a href={`mailto:${site.contact.email}`} className="link-underline text-palm">
                {site.contact.email}
              </a>
              .
            </p>
          </div>
        </div>

        {/* Honest status */}
        <div ref={statusRef} tabIndex={-1} aria-live="polite" className="mt-8 outline-none">
          {status.kind === "invalid" && (
            <p className="border-l-2 border-[#9b2c1f] bg-[#9b2c1f]/5 px-5 py-4 text-[#8a2518]" role="alert">
              Please check {status.count === 1 ? "the highlighted field" : `the ${status.count} highlighted fields`} before continuing.
            </p>
          )}
          {status.kind === "whatsapp" && (
            <div className="border-l-2 border-gold bg-sand/50 px-5 py-5">
              <p className="font-medium text-palm">
                Your inquiry has been prepared in WhatsApp for our {status.role}. Please tap Send to complete it.
              </p>
              <p className="mt-2 text-sm text-muted">
                If WhatsApp did not open,{" "}
                <a href={status.url} target="_blank" rel="noopener noreferrer" className="link-underline text-palm">
                  open it here
                </a>{" "}
                or copy your inquiry below.
              </p>
            </div>
          )}
          {status.kind === "email" && (
            <div className="border-l-2 border-gold bg-sand/50 px-5 py-5">
              <p className="font-medium text-palm">
                {status.truncated
                  ? "Your inquiry is longer than some email apps accept in a link, so we have copied it for you. Please paste it into the email that has opened, then press Send."
                  : "Your email app should now open with your inquiry filled in. Please review it and press Send to complete it."}
              </p>
              <p className="mt-2 text-sm text-muted">
                If no email app opened, copy your inquiry below and send it to{" "}
                <span className="font-medium text-ink">{site.contact.email}</span> from any email account.
              </p>
            </div>
          )}
        </div>

        <details className="group mt-8 border-y border-palm/15">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-label text-xs tracking-[0.2em] text-palm uppercase">
            Preview or copy your message
            <span aria-hidden="true" className="text-lg transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="pb-6">
            <pre className="max-h-80 overflow-auto bg-ivory-50 p-5 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">
              {message}
            </pre>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button type="button" onClick={copy} className="btn btn-outline min-h-11! py-2!">
                Copy inquiry
              </button>
              <span aria-live="polite" className="text-sm text-muted">
                {copied === "ok" && "Copied to your clipboard."}
                {copied === "fail" && "Copying is blocked in this browser — please select the text above and copy it manually."}
              </span>
            </div>
          </div>
        </details>

        <p className="mt-8 text-sm leading-relaxed text-muted">
          Sending an inquiry does not confirm a booking. We will reply personally with availability and details; a stay is only
          confirmed once we have agreed it with you in writing.
        </p>
        <button
          type="button"
          className="mt-2 inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-4 hover:text-palm"
          onClick={() => {
            inquiryStore.reset();
            setTouched({});
            setShowAll(false);
            setStatus({ kind: "idle" });
            setCopied("idle");
          }}
        >
          Clear the form and start again
        </button>
      </section>
    </form>
  );
}

function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 004.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0012.04 2zm0 18.15h-.01a8.23 8.23 0 01-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 01-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 012.41 5.82c0 4.54-3.7 8.23-8.23 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="2.5" y="5" width="19" height="14" />
      <path d="M3 6l9 7 9-7" />
    </svg>
  );
}
