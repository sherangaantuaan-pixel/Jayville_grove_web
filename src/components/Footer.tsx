import Link from "next/link";
import { nav, site } from "@/config/site";
import { LogoFull } from "./Logo";
import { buildWhatsAppUrl } from "@/lib/inquiry";
import { whatsappLines } from "@/lib/whatsapp";

export default function Footer() {
  const socials = Object.entries(site.social).filter(([, url]) => url) as [string, string][];
  const year = new Date().getFullYear();

  return (
    <footer className="on-dark bg-palm-950 text-ivory">
      <div className="container-grove grid grid-cols-2 gap-x-6 gap-y-12 py-16 md:grid-cols-12 md:gap-14 md:py-24">
        <div className="order-1 col-span-2 md:order-none md:col-span-4">
          <div className="inline-block bg-ivory px-6 py-4">
            <LogoFull className="w-52" sizes="208px" />
          </div>
          <p className="mt-8 max-w-xs text-sm leading-relaxed text-ivory/75">
            A private villa among coconut palms in {site.location.area}, {site.location.country}.
          </p>
        </div>

        <nav aria-label="Footer" className="order-2 md:order-none md:col-span-2 md:col-start-6">
          <h2 className="font-label text-xs tracking-[0.24em] text-gold-soft uppercase">Explore</h2>
          <ul className="mt-4 space-y-0 sm:mt-6">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="inline-flex min-h-11 items-center text-ivory/85 transition-colors hover:text-ivory sm:min-h-9">
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/inquiries" className="inline-flex min-h-11 items-center text-ivory/85 transition-colors hover:text-ivory sm:min-h-9">
                Inquiries
              </Link>
            </li>
          </ul>
        </nav>

        <div className="order-4 col-span-2 md:order-none md:col-span-3">
          <h2 className="font-label text-xs tracking-[0.24em] text-gold-soft uppercase">Contact</h2>
          <ul className="mt-4 space-y-1 text-ivory/85 sm:mt-6 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center sm:[&_a]:min-h-9">
            <li>
              <a href={`mailto:${site.contact.email}`} className="link-underline break-all hover:text-ivory">
                {site.contact.email}
              </a>
            </li>
            {whatsappLines.map((w) => (
              <li key={w.number}>
                <a
                  href={buildWhatsAppUrl(w.number, "Hello Jay Ville Grove, I would like to check availability for a stay.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-underline hover:text-ivory"
                >
                  WhatsApp · {w.role} <span className="ml-1 text-ivory/60">{w.display}</span>
                  <span className="sr-only"> (opens WhatsApp in a new tab)</span>
                </a>
              </li>
            ))}
            {site.listings.bookingCom && (
              <li>
                <a href={site.listings.bookingCom} target="_blank" rel="noopener noreferrer" className="link-underline hover:text-ivory">
                  Book &amp; reviews on Booking.com<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            )}
            {site.listings.airbnb && (
              <li>
                <a href={site.listings.airbnb} target="_blank" rel="noopener noreferrer" className="link-underline hover:text-ivory">
                  Book &amp; reviews on Airbnb<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            )}
            <li>
              <a href={site.googleProfileUrl} target="_blank" rel="noopener noreferrer" className="link-underline hover:text-ivory">
                Google Maps &amp; reviews<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </div>

        <div className="order-3 md:order-none md:col-span-2">
          <h2 className="font-label text-xs tracking-[0.24em] text-gold-soft uppercase">Location</h2>
          <address className="mt-6 not-italic text-ivory/85">
            {site.location.area}
            <br />
            {site.location.region}
            <br />
            {site.location.country}
          </address>
          {socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-4 text-sm">
              {socials.map(([name, url]) => (
                <li key={name}>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="link-underline capitalize text-ivory/85 hover:text-ivory">
                    {name}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="border-t border-ivory/10">
        <div className="container-grove flex flex-col gap-3 py-7 text-xs leading-relaxed text-ivory/65 md:flex-row md:items-center md:justify-between">
          <p>
            © {year} {site.name}. {site.tagline}.
          </p>
          <p className="max-w-xl md:text-right">
            Villa photographs are of the property. Images labelled “Illustrative” on the Experiences page are AI-generated
            to suggest the experience and are not photographs taken at Jay Ville Grove.
          </p>
        </div>
      </div>
    </footer>
  );
}
