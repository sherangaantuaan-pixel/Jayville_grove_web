import Img from "@/components/Img";
import Link from "next/link";
import type { Metadata } from "next";
import { site } from "@/config/site";
import { BOOK_HREF } from "@/config/features";
import { photo } from "@/data/photos";
import { experiences } from "@/data/experiences";
import { ArrowRight, Frame, InquiryBand } from "@/components/ui";
import HeroVideo from "@/components/HeroVideo";
import heroMeta from "@/data/hero-meta.generated.json";
import { LogoMark } from "@/components/Logo";
import { pageJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import FoodStations from "@/components/FoodStations";
import GuestReviews from "@/components/GuestReviews";
import { NumberWord, numberWord, pad2 } from "@/lib/format";

const TITLE = `${site.name} — Private Villa near Colombo & Airport, Sri Lanka`;
const DESCRIPTION = `Private ${site.stay.bedrooms}-bedroom luxury villa in Gampaha District, Western Province, Sri Lanka — 35 min from the airport, 45 min from Colombo. Pool, Wi-Fi, en-suite rooms.`;

export const metadata: Metadata = {
  ...pageMetadata({
    title: TITLE,
    description: DESCRIPTION,
    path: "/",
    socialTitle: TITLE,
    socialDescription: `Private ${site.stay.bedrooms}-bedroom luxury pool villa in Gampaha, Sri Lanka — 35 min from the airport, 45 min from Colombo. En-suite rooms, Wi-Fi, BBQ. Book on WhatsApp or email.`,
  }),
  title: { absolute: TITLE },
};

const interiorChapters = [
  { slug: "living-day-wide", label: "Living & Dining", text: "An open, light-filled room for long breakfasts and unhurried evenings together." },
  { slug: "bedroom-velvet-blue", label: "Bedrooms", text: `${NumberWord(site.stay.bedrooms)} air-conditioned bedrooms, each dressed in deep, quiet tones.` },
  { slug: "bathroom-tropical-wide", label: "Bathrooms", text: `${NumberWord(site.stay.bathrooms)} attached luxury bathrooms — one for every bedroom — plus a powder room, finished in stone, glass and botanical detail.` },
  { slug: "living-day-kitchen-view", label: "Kitchen", text: "A full kitchen and pantry, ready for a home-cooked Sri Lankan meal." },
];

export default function HomePage() {
  const hero = site.heroVideo;
  const still = heroMeta["hero-pool-lawn"];

  return (
    <>
      <JsonLd data={pageJsonLd({ path: "/", name: TITLE, description: DESCRIPTION, image: "/og/og-home.jpg" })} />
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative flex min-h-[calc(100svh-4.75rem)] md:min-h-[calc(100svh-5.5rem)]" aria-labelledby="hero-title">
        <div data-hero-frame className="absolute inset-0 overflow-hidden bg-palm-950">
          <div data-hero-media className="absolute inset-0 origin-center">
            <Img
              src={hero?.poster ?? "/img/hero/hero-pool-lawn"}
              mobileSrc="/img/hero/hero-pool-lawn-portrait"
              alt={still.alt}
              fill
              priority
              sizes="100vw"
              quality={70}
              placeholder="blur"
              blurDataURL={still.blurDataURL}
              className="object-cover"
              style={{ objectPosition: "50% 62%" }}
            />
            {hero && <HeroVideo src1080={hero.src1080} src720={hero.src720} label="background film of the pool and garden" />}
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(to_top,rgba(23,38,31,0.9)_0%,rgba(23,38,31,0.62)_55%,rgba(23,38,31,0.22)_90%)] md:bg-[linear-gradient(to_top,rgba(23,38,31,0.82)_0%,rgba(23,38,31,0.35)_38%,rgba(23,38,31,0)_65%)]"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_right,rgba(23,38,31,0.62),rgba(23,38,31,0.2)_45%,transparent_70%)]" />
        </div>

        <div data-hero-copy className="hero-copy on-dark container-grove relative z-10 mt-auto pt-28 pb-16 sm:pb-24 md:pb-20">
          <h1 id="hero-title">
            <span className="eyebrow">Private Pool Villa · {site.location.area}, {site.location.country}</span>
            <span className="sr-only"> — </span>
            <span className="block display mt-5 max-w-4xl text-[2.55rem] leading-[0.98] xs:text-[3.1rem] sm:mt-6 sm:text-7xl lg:text-[6.5rem]">
            A private sanctuary <em>beneath the palms</em>
          </span>
          </h1>
          <p className="mt-5 max-w-xl text-[0.95rem] leading-relaxed text-ivory/90 sm:mt-6 sm:text-base md:text-lg">
            {NumberWord(site.stay.bedrooms)} bedrooms, a private pool and a garden of coconut palms — with a barbecue, hopper and
            koththu stations for long, flavourful evenings.
          </p>
          <div className="mt-8 flex flex-col gap-3 xs:flex-row sm:mt-9">
            <Link href="/villa" className="btn btn-ivory">
              Explore the Villa
            </Link>
            <Link href={BOOK_HREF} className="btn btn-ghost-light">
              Book Your Stay
            </Link>
          </div>
          <dl className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ivory/90 sm:mt-10">
            {site.travel.items.slice(0, 2).map((t) => (
              <div key={t.id} className="flex items-baseline gap-2">
                <dt className="sr-only">Drive to {t.place}</dt>
                <dd>
                  <span className="font-display text-xl text-ivory">{t.time}</span> to {t.id === "airport" ? "the airport" : t.label}
                </dd>
              </div>
            ))}
            <div>
              <dt className="sr-only">Location</dt>
              <dd>
                <Link href="/location" className="link-underline">
                  {site.location.area}, {site.location.region}
                </Link>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ── Introduction ───────────────────────────────────── */}
      <section className="py-24 md:py-36" aria-labelledby="intro-title">
        <div className="container-grove grid items-center gap-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <LogoMark className="w-16" />
            <p className="eyebrow mt-10" data-reveal>
              Welcome to Jay Ville Grove
            </p>
            <h2 id="intro-title" className="display mt-6 text-[2.75rem] sm:text-6xl lg:text-[4.5rem]" data-reveal>
              Nature, heritage <em>&amp; luxury living</em>
            </h2>
            <div className="prose-grove mt-8 max-w-lg text-[1.05rem]" data-reveal>
              <p>
                <strong className="font-medium text-ink">Jay Ville Grove is a private {numberWord(site.stay.bedrooms)}-bedroom villa in{" "}
                {site.location.area}, Sri Lanka</strong>, set within a grove of coconut palms. Every bedroom has its own attached bathroom, and there is a powder room, Wi-Fi
                throughout, a fully equipped kitchen, a private swimming pool, a barbecue and dedicated hopper and koththu stations —
                ideal for families and friends, with a cook and housekeeping available on request.
              </p>
              <p>
                Mornings begin on the lawn. Afternoons drift between the pool and the shade of the veranda. Evenings settle into
                warm interiors made for gathering, with the sound of the garden never far away.
              </p>
            </div>
            <Link href="/villa" className="mt-10 inline-flex items-center gap-4 font-label text-sm tracking-[0.2em] text-palm uppercase" data-reveal>
              <span className="link-underline">Explore the Villa</span> <ArrowRight />
            </Link>
          </div>
          <div className="relative lg:col-span-6 lg:col-start-7">
            <Frame image={photo("veranda-pool-view")} sizes="(min-width: 1024px) 45vw, 90vw" className="aspect-[4/5] w-[86%]" mask />
            <Frame
              image={photo("living-day-wide")}
              sizes="(min-width: 1024px) 24vw, 50vw"
              className="absolute right-0 -bottom-12 aspect-[4/3] w-[52%] border-[10px] border-ivory md:-bottom-16"
              mask
            />
          </div>
        </div>
      </section>

      {/* ── Highlights ─────────────────────────────────────── */}
      <section className="bg-sand/60 py-16 md:py-20" aria-label="Villa highlights">
        <dl className="container-grove grid grid-cols-2 gap-y-10 md:grid-cols-4">
          {[
            { n: pad2(site.stay.bedrooms), t: "Bedrooms", d: "Air-conditioned" },
            { n: pad2(site.stay.bathrooms), t: "Bathrooms", d: "Attached + powder room" },
            { n: "01", t: "Private Pool", d: "Set into the lawn" },
            { n: pad2(site.foodStations.items.length), t: "Cooking Stations", d: "BBQ, hopper & koththu", italic: false },
          ].map((h, i) => (
            <div
              key={h.t}
              className={`px-4 md:px-8 ${i % 2 === 1 ? "border-l border-gold/50" : ""} ${i === 2 ? "md:border-l md:border-gold/50" : ""}`}
              data-reveal
            >
              <dt className="font-label text-xs tracking-[0.22em] text-gold-ink uppercase">{h.t}</dt>
              <dd className="mt-3">
                <span className={`block font-display text-5xl leading-none text-palm md:text-6xl ${h.italic ? "italic" : ""}`}>{h.n}</span>
                <span className="mt-2 block text-sm text-muted">{h.d}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── Pool feature ───────────────────────────────────── */}
      <section className="relative pt-24 pb-24 md:pt-36 md:pb-32" aria-labelledby="pool-title">
        <div className="relative h-[72svh] min-h-[26rem] md:h-[92svh]" data-parallax="8">
          <div className="absolute inset-0 overflow-hidden">
            <Img
              src={photo("exterior-villa-pool-terrace").src}
              alt={photo("exterior-villa-pool-terrace").alt}
              fill
              sizes="(max-width: 767px) 150vw, 100vw"
              placeholder="blur"
              blurDataURL={photo("exterior-villa-pool-terrace").blurDataURL}
              className="object-cover"
              style={{ objectPosition: "50% 28%" }}
              data-parallax-target=""
            />
          </div>
        </div>
        <div className="container-grove relative">
          <div className="relative -mt-28 bg-ivory p-8 sm:p-12 md:-mt-48 md:max-w-xl lg:p-14" data-reveal>
            <p className="eyebrow">The Pool</p>
            <h2 id="pool-title" className="display mt-6 text-4xl sm:text-5xl">
              Blue water, green lawn, <em>tall palms</em>
            </h2>
            <p className="mt-6 leading-relaxed text-muted">
              The private swimming pool sits beside a wide terrace and an open lawn, framed by coconut palms and a tropical garden
              — a place for a slow swim in the morning light or a quiet hour in the shade.
            </p>
          </div>
        </div>
      </section>

      <FoodStations />

      {/* ── Interiors ─────────────────────────────────────── */}
      <section className="py-24 md:py-36" aria-labelledby="interiors-title">
        <div className="container-grove grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-36">
              <p className="eyebrow" data-reveal>
                Inside the Villa
              </p>
              <h2 id="interiors-title" className="display mt-6 text-[2.6rem] sm:text-5xl lg:text-6xl" data-reveal>
                Interiors made for <em>slow evenings</em>
              </h2>
              <p className="mt-7 max-w-sm leading-relaxed text-muted" data-reveal>
                Dark timber, velvet and soft light inside; the green of the garden just beyond the curtains.
              </p>
              <Link href="/gallery" className="btn btn-outline mt-10" data-reveal>
                View the Gallery
              </Link>
            </div>
          </div>
          <div className="space-y-16 md:space-y-24 lg:col-span-7 lg:col-start-6">
            {interiorChapters.map((c, i) => (
              <article key={c.slug} className={i % 2 ? "md:pl-[16%]" : "md:pr-[8%]"}>
                <Frame image={photo(c.slug)} sizes="(min-width: 1024px) 50vw, 92vw" className="aspect-[3/2]" mask />
                <div className="mt-6 flex items-baseline gap-5" data-reveal>
                  <span className="font-label text-xs tracking-[0.2em] text-gold-ink">0{i + 1}</span>
                  <div>
                    <h3 className="font-display text-3xl text-palm">{c.label}</h3>
                    <p className="mt-2 max-w-md text-muted">{c.text}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Experiences preview ─────────────────────────────── */}
      <section className="bg-sand/60 py-24 md:py-32" aria-labelledby="exp-title">
        <div className="container-grove">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
            <div>
              <p className="eyebrow" data-reveal>
                Experiences
              </p>
              <h2 id="exp-title" className="display mt-6 text-[2.6rem] sm:text-5xl lg:text-6xl" data-reveal>
                Beyond the stay
              </h2>
              <p className="mt-6 max-w-xl leading-relaxed text-muted" data-reveal>
                Ayurveda, yoga in the garden, walks through the paddy fields and the flavours of a village kitchen — optional
                experiences arranged on request.
              </p>
            </div>
            <Link href="/experiences" className="btn btn-primary shrink-0" data-reveal>
              Discover Experiences <ArrowRight />
            </Link>
          </div>
        </div>
        <ul className="mt-14 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:thin] md:mx-auto md:grid md:max-w-[90rem] md:grid-cols-5 md:overflow-visible md:px-10 md:pb-0 xl:px-16">
          {experiences.map((e) => (
            <li key={e.id} className="w-[72vw] shrink-0 snap-start xs:w-[60vw] sm:w-[42vw] md:w-auto" data-reveal>
              <Link href={`/experiences#${e.id}`} className="group block">
                <div className="overflow-hidden">
                  <Frame
                    image={e.images[0]}
                    illustrative
                    sizes="(min-width: 768px) 20vw, 72vw"
                    className="aspect-[3/4] transition-transform duration-[1200ms] ease-[var(--ease-grove)] group-hover:scale-[1.04]"
                  />
                </div>
                <p className="mt-5 font-label text-xs tracking-[0.2em] text-gold-ink">{e.number}</p>
                <h3 className="mt-2 font-display text-2xl leading-tight text-palm">{e.title}</h3>
                <p className="mt-1 text-sm text-muted">{e.headline}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Location / arrival ─────────────────────────────── */}
      <section className="py-24 md:py-36" aria-labelledby="arrival-title">
        <div className="container-grove grid items-center gap-12 md:grid-cols-12">
          <Frame image={photo("garden-entrance-gate")} sizes="(min-width: 768px) 55vw, 92vw" className="aspect-[4/3] md:col-span-7" mask />
          <div className="md:col-span-5 md:col-start-8 lg:col-span-4 lg:col-start-9">
            <p className="eyebrow" data-reveal>
              Location
            </p>
            <h2 id="arrival-title" className="display mt-6 text-4xl sm:text-5xl" data-reveal>
              Where is <em>Jay Ville Grove?</em>
            </h2>
            <p className="mt-6 leading-relaxed text-ink" data-reveal>
              Jay Ville Grove is in {site.location.area}, {site.area.district.name}, in Sri Lanka’s {site.location.region} — a
              prime, little-known location between Colombo, the airport and the hill country. Private parking is within the grounds.
            </p>
            <dl className="mt-6 grid grid-cols-2 gap-px bg-gold/45" data-reveal>
              {site.travel.items.map((t) => (
                <div key={t.id} className="bg-ivory py-4 pr-4 first:pl-0 [&:nth-child(even)]:pl-4">
                  <dt className="font-label text-[0.7rem] tracking-[0.2em] text-gold-ink uppercase">{t.label}</dt>
                  <dd className="mt-1 font-display text-3xl text-palm">{t.time}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted">Approximate drive times; traffic varies.</p>
            <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:gap-8" data-reveal>
              <Link href="/location" className="inline-flex min-h-11 items-center gap-4 font-label text-sm tracking-[0.2em] text-palm uppercase">
                <span className="link-underline">Explore the Location</span> <ArrowRight />
              </Link>
              <a
                href={site.googleProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-4 font-label text-sm tracking-[0.2em] text-palm uppercase"
              >
                <span className="link-underline">Find Us on Google</span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <GuestReviews />

      <InquiryBand />
    </>
  );
}
