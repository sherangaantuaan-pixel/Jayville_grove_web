import { site } from "@/config/site";
import { reviews } from "@/data/reviews";

/**
 * "What our guests say": real reviews copied from Booking.com / Airbnb (src/data/reviews.ts),
 * always attributed, plus links to read every review on each platform. Shows only the links
 * until reviews are added — nothing is ever invented.
 */
export default function GuestReviews() {
  const platforms = [
    site.listings.bookingCom && { name: "Booking.com", href: site.listings.bookingCom, label: "Book or read reviews on Booking.com" },
    site.listings.airbnb && { name: "Airbnb", href: site.listings.airbnb, label: "Book or read reviews on Airbnb" },
    { name: "Google", href: site.googleProfileUrl, label: "Read our reviews on Google" },
  ].filter(Boolean) as { name: string; href: string; label: string }[];
  if (!platforms.length && !reviews.length) return null;

  return (
    <section className="py-24 md:py-32" aria-labelledby="reviews-title">
      <div className="container-grove">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <p className="eyebrow" data-reveal>
              Reviews &amp; booking
            </p>
            <h2 id="reviews-title" className="display mt-6 text-[2.6rem] sm:text-5xl lg:text-6xl" data-reveal>
              What our guests <em>say</em>
            </h2>
          </div>
          <p className="text-muted md:col-span-4 md:col-start-9" data-reveal>
            {reviews.length
              ? "In their own words, from our listings. Read every review — or book your stay — on the platforms below."
              : "Read genuine reviews from guests who have stayed with us. You can also book Jay Ville Grove on Booking.com and Airbnb — or directly with us by WhatsApp or email."}
          </p>
        </div>

        {reviews.length > 0 && (
          <ul className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r, i) => (
              <li key={i} className="flex flex-col justify-between border border-palm/15 bg-ivory-50 p-7 md:p-8" data-reveal>
                <figure>
                  {r.score && (
                    <p className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">
                      {r.score} <span className="text-muted">· {r.source}</span>
                    </p>
                  )}
                  <blockquote className="mt-4 font-display text-[1.35rem] leading-snug text-palm">“{r.quote}”</blockquote>
                  <figcaption className="mt-6 text-sm text-muted">
                    <span className="font-medium text-ink">{r.name}</span>
                    {r.country ? `, ${r.country}` : ""}
                    {r.date ? ` · ${r.date}` : ""}
                    {!r.score ? ` · ${r.source}` : ""}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        )}

        {platforms.length > 0 && (
          <div className="mt-12 flex flex-col gap-3 sm:flex-row sm:flex-wrap" data-reveal>
            {platforms.map((p) => (
              <a key={p.name} href={p.href} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                {p.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
