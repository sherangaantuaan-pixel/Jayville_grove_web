import Link from "next/link";
import type { Metadata } from "next";
import { asSystem } from "@/server/db";
import { getRequestForGuest } from "@/server/services/bookings";
import { diffDays, formatLongDate } from "@/lib/booking/dates";
import { formatMoney } from "@/lib/booking/money";
import { STATUS_LABEL } from "@/lib/booking/status";
import { site } from "@/config/site";
import { LogoMark } from "@/components/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your booking request", robots: { index: false, follow: false } };

export default async function RequestPage({ params, searchParams }: { params: Promise<{ reference: string }>; searchParams: Promise<{ t?: string; duplicate?: string }> }) {
  const { reference } = await params;
  const { t, duplicate } = await searchParams;
  const request = t ? await asSystem((tx) => getRequestForGuest(tx, reference.toUpperCase(), t)).catch(() => null) : null;

  return (
    <section className="py-16 md:py-24">
      <div className="container-grove max-w-3xl">
        <LogoMark className="w-14" />
        <p className="eyebrow mt-8">Booking request</p>
        {request ? (
          <>
            <h1 className="display mt-6 text-4xl sm:text-6xl">
              Thank you{request.firstName ? `, ${request.firstName}` : ""} — <em>request received</em>
            </h1>
            <p className="lede mt-6 text-muted">
              Your request is <strong className="text-ink">not yet a confirmed reservation</strong>. We are checking availability now and will reply
              personally by email or WhatsApp.
            </p>
            <dl className="mt-10 grid gap-px bg-palm/15 sm:grid-cols-2">
              {[
                ["Reference", request.reference],
                ["Status", STATUS_LABEL[request.status]],
                ["Check-in", formatLongDate(request.checkIn)],
                ["Check-out", formatLongDate(request.checkOut)],
                ["Nights", String(diffDays(request.checkIn, request.checkOut))],
                ["Guests", `${request.adults} adult${request.adults === 1 ? "" : "s"}${request.children ? `, ${request.children} child${request.children === 1 ? "" : "ren"}` : ""}`],
                ["Estimate shown", request.quotedTotal != null ? formatMoney(request.quotedTotal, request.currency) : "Quotation to follow"],
              ].map(([k, v]) => (
                <div key={k} className="bg-ivory-50 p-5">
                  <dt className="font-label text-[0.7rem] tracking-[0.2em] text-gold-ink uppercase">{k}</dt>
                  <dd className="mt-2 font-display text-2xl text-palm">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm text-muted">Please keep your reference <strong className="text-ink">{request.reference}</strong>. Bookmark this page to check its status.</p>
          </>
        ) : (
          <>
            <h1 className="display mt-6 text-4xl sm:text-6xl">
              {duplicate ? <>We already have <em>your request</em></> : <>Booking <em>request</em></>}
            </h1>
            <p className="lede mt-6 text-muted">
              {duplicate
                ? `A request with these details was already received (reference ${reference.toUpperCase()}). There is no need to send it again — we will reply personally.`
                : "This link is incomplete or has expired. If you sent a request, we have it and will reply personally."}
            </p>
          </>
        )}
        <div className="mt-12 flex flex-col gap-3 sm:flex-row">
          <Link href="/" className="btn btn-outline">Back to Home</Link>
          <a href={`mailto:${site.contact.email}?subject=${encodeURIComponent(`Booking request ${reference.toUpperCase()}`)}`} className="btn btn-primary">
            Email Us About This Request
          </a>
        </div>
      </div>
    </section>
  );
}
