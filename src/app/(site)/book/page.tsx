import Link from "next/link";
import { asSystem } from "@/server/db";
import { publicCalendar } from "@/server/services/bookings";
import { getProperty } from "@/server/services/property";
import BookingFlow from "@/components/booking/BookingFlow";
import JsonLd from "@/components/JsonLd";
import { pageJsonLd, pageMetadata } from "@/lib/seo";
import { site } from "@/config/site";

export const dynamic = "force-dynamic";

const TITLE = "Book Your Stay";
const DESCRIPTION =
  "Check availability and request to book Jay Ville Grove, a private pool villa in Gampaha, Sri Lanka — about 35 minutes from the airport and 45 minutes from Colombo.";

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/book" });

async function loadCalendar() {
  try {
    return await asSystem(async (tx) => publicCalendar(tx, await getProperty(tx)));
  } catch (e) {
    console.error("booking calendar unavailable", (e as Error).message);
    return null;
  }
}

export default async function BookPage() {
  const calendar = await loadCalendar();
  return (
    <>
      <JsonLd data={pageJsonLd({ path: "/book", name: TITLE, description: DESCRIPTION, crumbs: [{ name: "Home", path: "/" }, { name: "Book Your Stay", path: "/book" }] })} />
      <section className="pt-14 pb-10 md:pt-20 md:pb-14" aria-labelledby="book-title">
        <div className="container-grove grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <p className="eyebrow">Book Your Stay</p>
            <h1 id="book-title" className="display mt-6 text-[2.7rem] sm:text-6xl lg:text-[5rem]">
              Request your <em>dates</em>
            </h1>
          </div>
          <p className="lede text-muted md:col-span-4 md:col-start-9">
            Choose your dates, see an estimate, and send a request. We confirm every booking personally — usually by email or WhatsApp.
          </p>
        </div>
      </section>
      <section className="pb-24 md:pb-32">
        <div className="container-grove">
          {calendar && calendar.bookingEnabled ? (
            <BookingFlow calendar={calendar} inquiryHref="/inquiries#inquiry-form" />
          ) : (
            <div className="max-w-2xl border border-palm/15 bg-ivory-50 p-8">
              <h2 className="font-display text-3xl text-palm">Online requests are temporarily unavailable</h2>
              <p className="mt-4 text-muted">Please send us an inquiry with your dates — we will reply personally with availability and rates.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/inquiries#inquiry-form" className="btn btn-primary">Send an Inquiry</Link>
                <a href={`mailto:${site.contact.email}`} className="btn btn-outline">Email Us</a>
              </div>
            </div>
          )}
          <p className="mt-12 text-sm text-muted">
            Prefer to talk first?{" "}
            <Link href="/inquiries" className="link-underline text-palm">Send a general inquiry</Link> or email{" "}
            <a href={`mailto:${site.contact.email}`} className="link-underline text-palm">{site.contact.email}</a>.
          </p>
        </div>
      </section>
    </>
  );
}
