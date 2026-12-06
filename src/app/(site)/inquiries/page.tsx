import Link from "next/link";
import { site } from "@/config/site";
import { BOOKING_SYSTEM_ON } from "@/config/features";
import { photo } from "@/data/photos";
import { buildWhatsAppUrl } from "@/lib/inquiry";
import { whatsappLines } from "@/lib/whatsapp";
import { pageJsonLd, pageMetadata } from "@/lib/seo";
import InquiryForm from "@/components/inquiry/InquiryForm";
import { Frame } from "@/components/ui";
import { LogoFull } from "@/components/Logo";
import JsonLd from "@/components/JsonLd";

const TITLE = "Book Your Stay · Private Villa in Gampaha";
const DESCRIPTION =
  "Check availability at Jay Ville Grove, a private villa near Colombo and the airport. Message our founder or manager on WhatsApp, or email — we reply personally.";

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/inquiries" });

const steps = [
  ["Share your details", "Your dates, group and any experiences you are curious about."],
  ["Choose WhatsApp or email", "Your message opens ready to review in the app you prefer."],
  ["Press send", "Nothing is sent until you do — you stay in control."],
  ["We reply personally", "With availability and details. A booking is only confirmed in writing."],
];

export default function InquiriesPage() {
  return (
    <>
      <JsonLd data={pageJsonLd({ path: "/inquiries", name: TITLE, description: DESCRIPTION, type: "ContactPage", crumbs: [{ name: "Home", path: "/" }, { name: "Inquiries", path: "/inquiries" }] })} />
      <section className="pt-16 pb-16 md:pt-24 md:pb-20" aria-labelledby="inq-title">
        <div className="container-grove grid gap-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <h1 id="inq-title">
              <span className="eyebrow">Book Your Stay · Check Availability</span>
              <span className="sr-only"> — </span>
              <span className="block display mt-6 text-[3rem] sm:text-7xl lg:text-[5.5rem]">
              Plan your stay <em>with us</em>
            </span>
            </h1>
          </div>
          <p className="lede text-muted md:col-span-4 md:col-start-9">
            Tell us a little about your visit. We will come back to you personally — by WhatsApp or email, whichever suits you.
          </p>
        </div>
      </section>

      {BOOKING_SYSTEM_ON && (
      <section className="pb-12" aria-label="How would you like to start?">
        <div className="container-grove grid gap-3 md:grid-cols-2">
          <Link href="/book" className="group flex flex-col justify-between border border-palm/20 bg-ivory-50 p-6 transition-colors hover:border-palm">
            <span className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">Know your dates?</span>
            <span className="mt-2 font-display text-3xl text-palm">Request to book</span>
            <span className="mt-2 text-sm text-muted">See live availability and an estimate, then send a booking request. We confirm personally.</span>
            <span className="mt-4 text-sm text-palm underline underline-offset-4">Book Your Stay →</span>
          </Link>
          <a href="#inquiry-form" className="group flex flex-col justify-between border border-palm/20 bg-ivory-50 p-6 transition-colors hover:border-palm">
            <span className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">Still planning?</span>
            <span className="mt-2 font-display text-3xl text-palm">General inquiry</span>
            <span className="mt-2 text-sm text-muted">Ask about dates, experiences or anything else — continue by email or WhatsApp.</span>
            <span className="mt-4 text-sm text-palm underline underline-offset-4">Write to us ↓</span>
          </a>
        </div>
      </section>
      )}

      <section className="pb-24 md:pb-32" aria-label="Inquiry form">
        <div className="container-grove grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <InquiryForm />
          </div>

          <aside className="lg:col-span-4 lg:col-start-9" aria-label="Contact information">
            <div className="space-y-12 lg:sticky lg:top-32">
              <Frame image={photo("veranda-pool-view")} sizes="(min-width: 1024px) 30vw, 92vw" className="hidden aspect-[4/3] lg:block" />
              <div>
                <h2 className="font-label text-xs tracking-[0.24em] text-gold-ink uppercase">What happens next</h2>
                <ol className="mt-6 space-y-5">
                  {steps.map(([t, d], i) => (
                    <li key={t} className="flex gap-5">
                      <span className="font-display text-2xl leading-none text-gold-ink">{i + 1}</span>
                      <div>
                        <p className="font-medium text-palm">{t}</p>
                        <p className="mt-1 text-sm text-muted">{d}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="border-t border-palm/15 pt-8">
                <h2 className="font-label text-xs tracking-[0.24em] text-gold-ink uppercase">Contact directly</h2>
                <ul className="mt-5 space-y-3 text-ink">
                  <li>
                    <span className="text-sm text-muted">Email</span>
                    <br />
                    <a href={`mailto:${site.contact.email}`} className="link-underline text-palm">
                      {site.contact.email}
                    </a>
                  </li>
                  {whatsappLines.map((w) => (
                    <li key={w.number}>
                      <span className="text-sm text-muted">WhatsApp · {w.role} ({w.country})</span>
                      <br />
                      <a
                        href={buildWhatsAppUrl(w.number, "Hello Jay Ville Grove, I would like to check availability for a stay.")}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link-underline text-palm"
                      >
                        {w.display}
                        <span className="sr-only"> (opens WhatsApp in a new tab)</span>
                      </a>
                    </li>
                  ))}
                  {(site.listings.bookingCom || site.listings.airbnb) && (
                    <li>
                      <span className="text-sm text-muted">Book or read our reviews on</span>
                      <br />
                      {site.listings.bookingCom && (
                        <a href={site.listings.bookingCom} target="_blank" rel="noopener noreferrer" className="link-underline text-palm">
                          Booking.com<span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      )}
                      {site.listings.bookingCom && site.listings.airbnb && <span className="text-muted"> · </span>}
                      {site.listings.airbnb && (
                        <a href={site.listings.airbnb} target="_blank" rel="noopener noreferrer" className="link-underline text-palm">
                          Airbnb<span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      )}
                    </li>
                  )}
                  {site.social.facebook && (
                    <li>
                      <span className="text-sm text-muted">Facebook</span>
                      <br />
                      <a href={site.social.facebook} target="_blank" rel="noopener noreferrer" className="link-underline text-palm">
                        Follow Jay Ville Grove<span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </li>
                  )}
                  <li>
                    <span className="text-sm text-muted">Google</span>
                    <br />
                    <a href={site.googleProfileUrl} target="_blank" rel="noopener noreferrer" className="link-underline text-palm">
                      Google Maps &amp; reviews<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                </ul>
              </div>
              <LogoFull className="w-44 opacity-95" sizes="176px" />
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
