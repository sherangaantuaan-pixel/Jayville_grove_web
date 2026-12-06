import Img from "@/components/Img";
import Link from "next/link";
import { site } from "@/config/site";
import { photo } from "@/data/photos";
import { ArrowRight, Frame, InquiryBand } from "@/components/ui";
import heroMeta from "@/data/hero-meta.generated.json";
import JsonLd from "@/components/JsonLd";
import { pageJsonLd, pageMetadata } from "@/lib/seo";
import FoodStations from "@/components/FoodStations";
import { NumberWord, numberWord } from "@/lib/format";
import { formatDate } from "@/lib/inquiry";

const TITLE = `${site.stay.bedrooms}-Bedroom Private Pool Villa, Gampaha`;
const DESCRIPTION = `Inside Jay Ville Grove, Gampaha: ${numberWord(site.stay.bedrooms)} air-conditioned en-suite bedrooms, a powder room, Wi-Fi, a full kitchen, a private pool, BBQ and a cook on request.`;

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/villa",
  image: "/og/og-villa.jpg",
  imageAlt: "Jay Ville Grove villa beside its private swimming pool",
});

const chapters = [
  {
    id: "architecture",
    eyebrow: "Architecture",
    title: (
      <>
        Low, white and <em>open to the garden</em>
      </>
    ),
    text: [
      "A single-storey villa of white walls, dark-tiled roofs and covered verandas, set back behind a patterned courtyard and flowering shrubs.",
      "Paved paths and a curving driveway lead through lawns and young trees, with private parking within the grounds.",
    ],
    images: ["exterior-villa-courtyard", "garden-driveway"],
  },
  {
    id: "living",
    eyebrow: "Living & Dining",
    title: (
      <>
        Gathered under <em>soft light</em>
      </>
    ),
    text: [
      "The living and dining room is one generous, open space — channel-tufted sofas, a sculptural chandelier and full-height sheer curtains that soften the daylight.",
      "A long dining table with green velvet chairs is set beneath a textured artwork, made for shared meals that run late.",
    ],
    images: ["living-day-lounge", "dining-evening-portrait"],
  },
  {
    id: "kitchen",
    eyebrow: "Kitchen & Pantry",
    title: (
      <>
        A kitchen for <em>real cooking</em>
      </>
    ),
    text: [
      "The open kitchen has a dark stone island and breakfast bar, a pantry, refrigerator and microwave — everything needed for a relaxed home-cooked meal.",
      "A washing machine is also available.",
    ],
    images: ["living-day-kitchen-view", "kitchen-island-pendants"],
  },
  {
    id: "bedrooms",
    eyebrow: "Bedrooms",
    title: (
      <>
        {NumberWord(site.stay.bedrooms)} rooms, <em>cool and quiet</em>
      </>
    ),
    text: [
      `Each of the ${numberWord(site.stay.bedrooms)} bedrooms is air-conditioned and dressed in deep, restful tones — upholstered headboards, layered linens and full-height curtains.`,
      "Full-height curtains draw closed for deep, undisturbed sleep after a long day in the sun.",
    ],
    images: ["bedroom-velvet-blue", "bedroom-agate-wide", "bedroom-crimson-throw"],
  },
  {
    id: "bathrooms",
    eyebrow: "Bathrooms",
    title: (
      <>
        Stone, glass <em>&amp; botanical detail</em>
      </>
    ),
    text: [
      `${NumberWord(site.stay.bathrooms)} bathrooms finished with real character — veined marble, warm stone and wood, and a tropical leaf feature wall — with glass-enclosed showers and softly backlit mirrors.`,
    ],
    images: ["bathroom-tropical-wide", "bathroom-marble", "bathroom-stone-wood"],
  },
] as const;

const groups = ["Rooms", "Living", "Kitchen", "Outdoors", "Outdoor Dining", "Services"] as const;

export default function VillaPage() {
  const ext = photo("exterior-villa-pool-terrace");
  return (
    <>
      <JsonLd data={pageJsonLd({ path: "/villa", name: TITLE, description: DESCRIPTION, image: "/og/og-villa.jpg", crumbs: [{ name: "Home", path: "/" }, { name: "The Villa", path: "/villa" }], extra: [] })} />

      {/* ── Page hero ───────────────────────────── */}
      <section className="pt-16 md:pt-24" aria-labelledby="villa-title">
        <div className="container-grove grid gap-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <h1 id="villa-title">
              <span className="eyebrow">{site.stay.bedrooms}-Bedroom Private Villa · {site.location.area}, {site.location.country}</span>
              <span className="sr-only"> — </span>
              <span className="block display mt-6 text-[3rem] sm:text-7xl lg:text-[6rem]">
              A private home <em>in the grove</em>
            </span>
            </h1>
          </div>
          <p className="lede text-muted md:col-span-4 md:col-start-9">
            {NumberWord(site.stay.bedrooms)} air-conditioned bedrooms, each with its own attached bathroom, a powder room, Wi-Fi throughout,
            a private pool, a barbecue and hopper and koththu stations — set among coconut palms in{" "}
            {site.location.area}, {site.location.country}.
          </p>
        </div>
        <div className="mt-14 md:mt-20">
          <div className="relative h-[62svh] min-h-[22rem] overflow-hidden md:h-[88svh]" data-parallax="7">
            <Img
              src={ext.src}
              // Phones get a 3:4 crop of the same photo: the window they show anyway, at the same
              // on-screen sharpness, without downloading the cropped-away sides (≈40% fewer bytes).
              mobileSrc="/img/hero/hero-villa-terrace-portrait"
              mobileSizes="80vw"
              alt={ext.alt}
              fill
              priority
              sizes="(max-width: 767px) 130vw, 100vw"
              placeholder="blur"
              blurDataURL={ext.blurDataURL}
              className="object-cover"
              style={{ objectPosition: "50% 30%" }}
              data-parallax-target=""
            />
          </div>
        </div>
      </section>

      {/* ── At a glance ───────────────────────────── */}
      <section className="py-20 md:py-28" aria-labelledby="glance-title">
        <div className="container-grove grid gap-12 md:grid-cols-12">
          <h2 id="glance-title" className="display text-4xl sm:text-5xl md:col-span-4" data-reveal>
            At a glance
          </h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 md:col-span-8">
            {[
              ["Bedrooms", String(site.stay.bedrooms), "Air-conditioned"],
              ["Bathrooms", String(site.stay.bathrooms), "Attached, plus a powder room"],
              ["Pool", "Private", "Set in the lawn"],
              ["Cooking Stations", String(site.foodStations.items.length), "BBQ, hopper & koththu"],
            ].map(([label, value, note]) => (
              <div key={label} className="border-t border-gold/60 pt-5" data-reveal>
                <dt className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">{label}</dt>
                <dd className="mt-3 font-display text-4xl text-palm">{value}</dd>
                <dd className="mt-1 text-sm text-muted">{note}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── Chapters ───────────────────────────── */}
      {chapters.map((c, i) => {
        const [main, ...rest] = c.images;
        const flip = i % 2 === 1;
        return (
          <section key={c.id} id={c.id} className={`py-20 md:py-28 ${i % 2 === 1 ? "bg-sand/50" : ""}`} aria-labelledby={`${c.id}-title`}>
            <div className="container-grove grid gap-10 lg:grid-cols-12 lg:gap-10">
              <div className={`lg:col-span-7 ${flip ? "lg:order-2 lg:col-start-6" : ""}`}>
                <Frame image={photo(main)} sizes="(min-width: 1024px) 56vw, 92vw" className="aspect-[3/2]" mask />
                {rest.length > 0 && (
                  <div className={`mt-3 grid gap-3 sm:mt-5 sm:gap-5 ${rest.length > 1 ? "grid-cols-2" : "w-2/3 grid-cols-1"} ${flip ? "" : "ml-auto"}`}>
                    {rest.map((slug) => (
                      <Frame
                        key={slug}
                        image={photo(slug)}
                        sizes="(min-width: 1024px) 28vw, 46vw"
                        className={photo(slug).orientation === "portrait" ? "aspect-[4/5]" : "aspect-[4/3]"}
                        mask
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className={`order-first lg:col-span-4 lg:self-center ${flip ? "lg:order-1 lg:col-start-1" : "lg:order-none lg:col-start-9"}`}>
                <p className="eyebrow" data-reveal>
                  {c.eyebrow}
                </p>
                <h2 id={`${c.id}-title`} className="display mt-6 text-4xl sm:text-5xl" data-reveal>
                  {c.title}
                </h2>
                <div className="prose-grove mt-7" data-reveal>
                  {c.text.map((t) => (
                    <p key={t}>{t}</p>
                  ))}
                </div>
              </div>
            </div>
          </section>
        );
      })}

      {/* ── Pool & gardens (ambient film) ───────────────────────────── */}
      <section id="pool" className="on-dark bg-palm-950 py-20 text-ivory md:py-28" aria-labelledby="pool-title">
        <div className="container-grove">
          <div className="grid gap-10 md:grid-cols-12 md:items-end">
            <div className="md:col-span-6">
              <p className="eyebrow" data-reveal>
                Pool &amp; Gardens
              </p>
              <h2 id="pool-title" className="display mt-6 text-4xl sm:text-5xl lg:text-6xl" data-reveal>
                Where the day <em>slows down</em>
              </h2>
            </div>
            <p className="lede md:col-span-5 md:col-start-8" data-reveal>
              A private, blue-tiled pool set into the lawn, a covered veranda for the hottest hours, and a garden of coconut palms,
              banana and flowering shrubs all around.
            </p>
          </div>
          <div className="relative mt-14 aspect-[4/5] overflow-hidden bg-palm sm:aspect-video" data-reveal-mask="">
            <Img
              src="/img/hero/hero-veranda"
              alt={heroMeta["hero-veranda"].alt}
              fill
              sizes="(min-width: 1440px) 1312px, 100vw"
              placeholder="blur"
              blurDataURL={heroMeta["hero-veranda"].blurDataURL}
              className="object-cover"
              style={{ objectPosition: "50% 70%" }}
            />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-5">
            <Frame image={photo("pool-garden-edge")} sizes="(min-width: 1024px) 45vw, 46vw" className="aspect-[4/3]" mask />
            <Frame image={photo("pool-lawn-palms")} sizes="(min-width: 1024px) 45vw, 46vw" className="aspect-[4/3]" mask />
          </div>
        </div>
      </section>

      <FoodStations tone="light" />

      {/* ── Amenities ───────────────────────────── */}
      <section className="py-24 md:py-32" aria-labelledby="amenities-title">
        <div className="container-grove grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="eyebrow" data-reveal>
              Amenities
            </p>
            <h2 id="amenities-title" className="display mt-6 text-4xl sm:text-5xl" data-reveal>
              Everything in its place
            </h2>
            <p className="mt-6 max-w-sm text-muted" data-reveal>
              Listed here are the facilities we have confirmed. If there is something specific you need, simply ask in your inquiry.
            </p>
          </div>
          <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:col-span-7 lg:col-start-6">
            {groups.map((g) => {
              const items = site.amenities.filter((a) => a.group === g);
              if (!items.length) return null;
              return (
                <div key={g} data-reveal>
                  <h3 className="font-label text-xs tracking-[0.24em] text-gold-ink uppercase">{g}</h3>
                  <ul className="mt-5 divide-y divide-palm/12 border-y border-palm/12">
                    {items.map((a) => (
                      <li key={a.label} className="flex items-center gap-4 py-3.5 text-ink">
                        <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-gold" />
                        {a.label}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Good to know ───────────────────────────── */}
      <section className="border-t border-palm/12 py-20" aria-labelledby="know-title">
        <div className="container-grove grid gap-10 md:grid-cols-12">
          <h2 id="know-title" className="display text-3xl sm:text-4xl md:col-span-4" data-reveal>
            Good to know
          </h2>
          <dl className="grid gap-8 sm:grid-cols-3 md:col-span-8" data-reveal>
            <div>
              <dt className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">Check-in / Check-out</dt>
              <dd className="mt-3 text-ink">
                {site.stay.checkIn && site.stay.checkOut
                  ? `From ${site.stay.checkIn} / by ${site.stay.checkOut}`
                  : "Times are confirmed with your booking."}
              </dd>
            </div>
            <div>
              <dt className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">Guests</dt>
              <dd className="mt-3 text-ink">
                {site.stay.maxGuests ? `Up to ${site.stay.maxGuests} guests.` : "Tell us your group size and we will advise."}
              </dd>
            </div>
            <div>
              <dt className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">Location</dt>
              <dd className="mt-3 text-ink">
                {site.location.area}, {site.location.region}, {site.location.country} — about 35 minutes from the airport and 45
                minutes from Colombo.{" "}
                <Link href="/location" className="link-underline text-palm">
                  Location &amp; drive times
                </Link>
                {" · "}
                <a href={site.googleProfileUrl} target="_blank" rel="noopener noreferrer" className="link-underline text-palm">
                  View on Google<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </dd>
            </div>
          </dl>
        </div>
        <div className="container-grove mt-14">
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-10">
            <Link href="/gallery" className="inline-flex min-h-11 items-center gap-4 font-label text-sm tracking-[0.2em] text-palm uppercase">
              <span className="link-underline">See every photograph</span> <ArrowRight />
            </Link>
            <Link href="/experiences" className="inline-flex min-h-11 items-center gap-4 font-label text-sm tracking-[0.2em] text-palm uppercase">
              <span className="link-underline">Experiences during your stay</span> <ArrowRight />
            </Link>
            <Link href="/questions" className="inline-flex min-h-11 items-center gap-4 font-label text-sm tracking-[0.2em] text-palm uppercase">
              <span className="link-underline">Questions &amp; answers</span> <ArrowRight />
            </Link>
          </div>
          <p className="mt-8 text-sm text-muted">
            Last updated <time dateTime={site.seo.contentUpdated}>{formatDate(site.seo.contentUpdated)}</time>
          </p>
        </div>
      </section>

      <InquiryBand />
    </>
  );
}
