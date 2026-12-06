import Img from "@/components/Img";
import Link from "next/link";
import { site } from "@/config/site";
import { photo } from "@/data/photos";
import { faq } from "@/data/faq";
import { numberWord } from "@/lib/format";
import { formatDate } from "@/lib/inquiry";
import { ids, pageJsonLd, pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { ArrowRight, Frame, InquiryBand } from "@/components/ui";
import heroMeta from "@/data/hero-meta.generated.json";

const TITLE = "Private Villa near Colombo & Airport, Gampaha";
const DESCRIPTION =
  "Jay Ville Grove is a private pool villa in Gampaha District, Western Province, Sri Lanka — about 35 minutes from the airport and 45 minutes from Colombo.";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/location",
  image: "/og/og-home.jpg",
  imageAlt: "Jay Ville Grove private pool villa in Gampaha, near Colombo and the airport",
});

const reasons = [
  {
    title: "Arriving or leaving Sri Lanka",
    text: "At about 35 minutes from Bandaranaike International Airport, the villa makes a calm first night after a long flight — or an unhurried last one before you fly home.",
  },
  {
    title: "Close to Colombo, away from its pace",
    text: "Colombo is about 45 minutes away for business, shopping or dinner in the city, while the villa itself sits quietly among coconut palms.",
  },
  {
    title: "A base between the coast and the hills",
    text: "Join the expressway at nearby Kadawatha and you can be down south on the coast in up to about 1.5 hours, or up in Kandy in about 2.5 hours.",
  },
];

export default function LocationPage() {
  const t = site.travel;
  const arrivalFaq = faq.find((g) => g.id === "arrival");
  const still = heroMeta["hero-pool-lawn"];
  const distances = t.items.map((i) => ({ "@type": "PropertyValue", name: `Approximate drive to ${i.place}`, value: i.long }));

  return (
    <>
      <JsonLd
        data={pageJsonLd({
          path: "/location",
          name: TITLE,
          description: DESCRIPTION,
          crumbs: [
            { name: "Home", path: "/" },
            { name: "Location", path: "/location" },
          ],
          mainEntity: { "@id": ids.lodging() },
          extra: [
            {
              "@type": "Place",
              "@id": `${new URL("/location", site.url).toString()}#place`,
              name: `${site.name}, ${site.location.area}`,
              description: DESCRIPTION,
              containedInPlace: { "@type": "AdministrativeArea", name: site.area.district.name, sameAs: site.area.district.url },
              additionalProperty: distances,
              ...(site.location.geo ? { geo: { "@type": "GeoCoordinates", ...site.location.geo } } : {}),
              hasMap: site.googleProfileUrl,
            },
          ],
        })}
      />

      {/* ── Intro ───────────────────────────── */}
      <section className="pt-16 md:pt-24" aria-labelledby="location-title">
        <div className="container-grove grid gap-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <h1 id="location-title">
              <span className="eyebrow">Private Villa in {site.area.district.name} · {site.location.region}, {site.location.country}</span>
              <span className="sr-only"> — </span>
              <span className="block display mt-6 text-[2.7rem] sm:text-6xl lg:text-[5.25rem]">
              Between Colombo, the airport <em>&amp; the hill country</em>
            </span>
            </h1>
          </div>
          <p className="lede md:col-span-5 md:col-start-8 lg:col-span-4 lg:col-start-9">
            <strong className="font-medium">Jay Ville Grove is a private villa in {site.location.area}</strong>, in Sri Lanka’s{" "}
            {site.location.region} — about 35 minutes by car from Bandaranaike International Airport and 45 minutes from
            Colombo, with the expressway close by at Kadawatha.
          </p>
        </div>

        {/* Drive times */}
        <div className="container-grove mt-14 md:mt-20">
          <h2 className="sr-only">Approximate drive times</h2>
          <dl className="grid grid-cols-2 gap-px bg-gold/45 lg:grid-cols-4">
            {t.items.map((i) => (
              <div key={i.id} className="flex flex-col bg-ivory p-5 sm:p-8" data-reveal>
                <dt className="font-label text-[0.7rem] tracking-[0.2em] text-gold-ink uppercase sm:text-xs">{i.label}</dt>
                <dd className="mt-3 font-display text-4xl leading-none text-palm sm:text-5xl lg:text-6xl">{i.time}</dd>
                <dd className="mt-3 text-sm leading-snug text-muted">
                  <a href={i.url} target="_blank" rel="noopener noreferrer" className="hover:text-palm">
                    {i.place}
                  </a>
                  <span className="hidden sm:inline"> — {i.detail}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-muted">{t.note}</p>
        </div>
      </section>

      {/* ── Photo ───────────────────────────── */}
      <section className="mt-16 md:mt-24" aria-label="The villa grounds">
        <div className="relative h-[52svh] min-h-[20rem] overflow-hidden md:h-[78svh]" data-parallax="7">
          <Img
            src="/img/hero/hero-pool-lawn"
            alt={still.alt}
            fill
            sizes="(max-width: 767px) 100vw, 100vw"
            placeholder="blur"
            blurDataURL={still.blurDataURL}
            className="object-cover"
            style={{ objectPosition: "50% 60%" }}
            data-parallax-target=""
          />
        </div>
      </section>

      {/* ── Why here ───────────────────────────── */}
      <section className="py-24 md:py-32" aria-labelledby="why-title">
        <div className="container-grove grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="eyebrow" data-reveal>
              Why stay here
            </p>
            <h2 id="why-title" className="display mt-6 text-4xl sm:text-5xl" data-reveal>
              A prime location, <em>quietly kept</em>
            </h2>
            <p className="mt-6 leading-relaxed text-muted" data-reveal>
              Few visitors realise how well placed {site.location.area} is: within easy reach of the capital and the airport, with the
              expressway opening up the whole island — yet surrounded by palms, paddy fields and village life.
            </p>
          </div>
          <ol className="space-y-10 lg:col-span-7 lg:col-start-6">
            {reasons.map((r, i) => (
              <li key={r.title} className="grid gap-3 border-t border-gold/50 pt-6 sm:grid-cols-[4rem_1fr]" data-reveal>
                <span className="font-display text-3xl text-gold-ink">0{i + 1}</span>
                <div>
                  <h3 className="font-display text-3xl text-palm">{r.title}</h3>
                  <p className="mt-3 max-w-xl leading-relaxed text-muted">{r.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Getting around ───────────────────────────── */}
      <section className="bg-sand/50 py-24 md:py-32" aria-labelledby="around-title">
        <div className="container-grove grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="eyebrow" data-reveal>
              Getting around
            </p>
            <h2 id="around-title" className="display mt-6 text-4xl sm:text-5xl" data-reveal>
              Down south or up to Kandy
            </h2>
            <p className="mt-6 leading-relaxed text-ink" data-reveal>
              {t.expressway.text}{" "}
              <a href={t.expressway.sources[1]} target="_blank" rel="noopener noreferrer" className="link-underline text-palm">
                Source<span className="sr-only">: Wikipedia (opens in a new tab)</span>
              </a>
            </p>
            <ul className="mt-8 space-y-3" data-reveal>
              {t.items.map((i) => (
                <li key={i.id} className="flex items-baseline justify-between gap-6 border-b border-palm/15 pb-3">
                  <span className="text-ink">{i.place}</span>
                  <span className="shrink-0 text-right font-display text-xl text-palm">{i.long}</span>
                </li>
              ))}
            </ul>
          </div>
          <Frame image={photo("garden-entrance-gate")} sizes="(min-width: 1024px) 50vw, 92vw" className="aspect-[4/3] lg:col-span-6 lg:col-start-7" mask />
        </div>
      </section>

      {/* ── The area ───────────────────────────── */}
      <section className="py-24 md:py-32" aria-labelledby="area-title">
        <div className="container-grove grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="eyebrow" data-reveal>
              The area
            </p>
            <h2 id="area-title" className="display mt-6 text-4xl sm:text-5xl" data-reveal>
              About {site.location.area}
            </h2>
          </div>
          <ul className="space-y-5 lg:col-span-7 lg:col-start-6" data-reveal>
            {site.area.facts.map((f) => (
              <li key={f.text} className="flex gap-4 leading-relaxed text-ink">
                <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-gold" />
                <span>
                  {f.text}{" "}
                  <a href={f.source} target="_blank" rel="noopener noreferrer" className="link-underline whitespace-nowrap text-sm text-palm">
                    Source<span className="sr-only">: Wikipedia (opens in a new tab)</span>
                  </a>
                </span>
              </li>
            ))}
            <li className="flex gap-4 leading-relaxed text-ink">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-gold" />
              <span>
                At the villa: {numberWord(site.stay.bedrooms)} bedrooms, a private pool, a barbecue and hopper and koththu stations —{" "}
                <Link href="/villa" className="link-underline text-palm">
                  see the villa
                </Link>
                {" "}or{" "}
                <Link href="/experiences" className="link-underline text-palm">
                  local experiences
                </Link>
                .
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* ── Local Q&A ───────────────────────────── */}
      {arrivalFaq && (
        <section className="border-t border-palm/12 py-24 md:py-28" aria-labelledby="loc-faq-title">
          <div className="container-grove grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 id="loc-faq-title" className="display text-4xl sm:text-5xl" data-reveal>
                Location questions
              </h2>
              <a
                href={site.googleProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-8 inline-flex min-h-11 items-center gap-4 font-label text-sm tracking-[0.2em] text-palm uppercase"
              >
                <span className="link-underline">Find Us on Google</span> <ArrowRight />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
            <div className="border-t border-palm/15 lg:col-span-7 lg:col-start-6">
              {arrivalFaq.items.map((item) => (
                <details key={item.q} className="group border-b border-palm/15">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-lg text-ink [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center border border-gold/70 text-gold-ink transition-transform duration-500 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-7 leading-relaxed text-muted">{item.a}</p>
                </details>
              ))}
              <p className="mt-8 text-sm text-muted">
                Last updated <time dateTime={site.seo.contentUpdated}>{formatDate(site.seo.contentUpdated)}</time>
              </p>
            </div>
          </div>
        </section>
      )}

      <InquiryBand />
    </>
  );
}
