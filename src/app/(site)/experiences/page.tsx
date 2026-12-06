import Img from "@/components/Img";
import Link from "next/link";
import { experienceHero, experiences, type Experience } from "@/data/experiences";
import { Frame } from "@/components/ui";
import ExperienceInquiryButton from "@/components/experiences/ExperienceInquiryButton";
import ExperiencePlanner from "@/components/experiences/ExperiencePlanner";
import JsonLd from "@/components/JsonLd";
import { experiencesItemList, pageJsonLd, pageMetadata } from "@/lib/seo";
import { site } from "@/config/site";

const TITLE = "Ayurveda, Yoga & Village Experiences";
const DESCRIPTION =
  "Sri Lankan experiences at Jay Ville Grove, Gampaha: in-villa Ayurvedic massage, Ayurveda near Yakkala, garden yoga, paddy walks, village cooking and coconut harvest.";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/experiences",
  image: "/og/og-experiences.jpg",
  imageAlt: "Mist over Sri Lankan paddy fields at sunrise (illustrative)",
});

function Details({ e, dark = false }: { e: Experience; dark?: boolean }) {
  return (
    <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3" data-reveal>
      {e.details.map((d) => (
        <li key={d} className={`flex items-center gap-3 text-sm ${dark ? "text-ivory/85" : "text-muted"}`}>
          <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-gold" />
          {d}
        </li>
      ))}
    </ul>
  );
}

function Heading({ e, id }: { e: Experience; id: string }) {
  return (
    <>
      <p className="eyebrow" data-reveal>
        Experience {e.number}
      </p>
      <h2 id={id} className="display mt-6 text-[2.7rem] sm:text-6xl lg:text-[4.5rem]" data-reveal>
        {e.title}
      </h2>
      <p className="mt-4 font-display text-2xl text-gold-ink italic sm:text-3xl [.on-dark_&]:text-gold-soft" data-reveal>
        {e.headline}
      </p>
    </>
  );
}

function Body({ e }: { e: Experience }) {
  return (
    <div className="prose-grove mt-8 max-w-xl" data-reveal>
      <p className="text-lg leading-relaxed text-ink! [.on-dark_&]:text-ivory/90!">{e.intro}</p>
      {e.body.map((t) => (
        <p key={t}>{t}</p>
      ))}
    </div>
  );
}

/* ── Scene 2: Ayurveda — two clearly separated options ── */
function AyurvedaScene({ e }: { e: Experience }) {
  return (
    <section id={e.id} className="scroll-mt-24 bg-ivory py-24 md:py-36" aria-labelledby={`${e.id}-title`}>
      <div className="container-grove grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Heading e={e} id={`${e.id}-title`} />
          <Body e={e} />
          <Details e={e} />
        </div>
        <div className="grid grid-cols-2 gap-5 lg:col-span-6 lg:col-start-7">
          <Frame image={e.images[0]} illustrative sizes="(min-width: 1024px) 26vw, 46vw" className="aspect-[4/5]" mask />
          <Frame image={e.images[1]} illustrative sizes="(min-width: 1024px) 26vw, 46vw" className="mt-16 aspect-[4/5]" mask />
        </div>
      </div>
      <div className="container-grove mt-20">
        <h3 className="sr-only">Two ways to experience Ayurveda</h3>
        <div className="grid gap-px bg-gold/40 md:grid-cols-2">
          {e.options.map((o, i) => (
            <article key={o.activity} className="flex flex-col bg-ivory p-8 md:p-12" data-reveal>
              <p className="font-label text-xs tracking-[0.24em] text-gold-ink uppercase">Option {i === 0 ? "A" : "B"}</p>
              <h4 className="mt-4 font-display text-3xl text-palm md:text-4xl">{o.title}</h4>
              <p className="mt-4 max-w-md flex-1 leading-relaxed text-muted">{o.description}</p>
              <div className="mt-8">
                <ExperienceInquiryButton activity={o.activity} label={i === 0 ? "Inquire About Massage" : "Inquire About Consultation"} variant={i === 0 ? "primary" : "outline"} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Scene 3: Yoga — calm, wide composition ── */
function YogaScene({ e }: { e: Experience }) {
  return (
    <section id={e.id} className="scroll-mt-24 bg-sand/60 py-24 md:py-36" aria-labelledby={`${e.id}-title`}>
      <div className="container-grove">
        <Frame image={e.images[0]} illustrative sizes="(min-width: 1440px) 1312px, 100vw" className="aspect-[4/5] sm:aspect-[16/9]" mask />
        <div className="mt-14 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Heading e={e} id={`${e.id}-title`} />
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <Body e={e} />
            <Details e={e} />
            <div className="mt-10" data-reveal>
              {e.options.map((o) => (
                <ExperienceInquiryButton key={o.activity} activity={o.activity} label="Inquire About Yoga" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Scene 4: Paddy fields — expansive landscape ── */
function PaddyScene({ e }: { e: Experience }) {
  const img = e.images[0];
  return (
    <section id={e.id} className="on-dark scroll-mt-24 bg-palm text-ivory" aria-labelledby={`${e.id}-title`}>
      <div className="relative h-[80svh] min-h-[28rem] overflow-hidden md:h-screen" data-parallax="9">
        <Img
          src={img.src}
          alt={img.alt}
          fill
          sizes="(max-width: 767px) 150vw, 100vw"
          placeholder={img.blurDataURL ? "blur" : "empty"}
          blurDataURL={img.blurDataURL}
          className="object-cover"
          data-parallax-target=""
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgba(25,59,47,1)_0%,rgba(25,59,47,0.7)_30%,rgba(25,59,47,0.15)_55%,transparent_70%)]" />
        <span className="illustrative-tag absolute top-4 left-4 md:top-8 md:left-8" aria-hidden="true">
          Illustrative
        </span>
      </div>
      <div className="hero-copy container-grove relative -mt-40 grid gap-10 pb-24 md:-mt-56 md:pb-36 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Heading e={e} id={`${e.id}-title`} />
        </div>
        <div className="lg:col-span-5 lg:col-start-8 lg:pt-28">
          <Body e={e} />
          <Details e={e} dark />
          <div className="mt-10" data-reveal>
            {e.options.map((o) => (
              <ExperienceInquiryButton key={o.activity} activity={o.activity} label="Inquire About a Walk" variant="ivory" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Scene 5: Village cooking — food-led storytelling ── */
function CookingScene({ e }: { e: Experience }) {
  const dishes = ["Pol roti", "Coconut sambol", "Village curries", "Rice-based meals", "Seasonal ingredients"];
  return (
    <section id={e.id} className="scroll-mt-24 bg-ivory py-24 md:py-36" aria-labelledby={`${e.id}-title`}>
      <div className="container-grove grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Frame image={e.images[0]} illustrative sizes="(min-width: 1024px) 46vw, 92vw" className="aspect-[4/5]" mask />
        </div>
        <div className="lg:col-span-5 lg:col-start-8 lg:pt-16">
          <Heading e={e} id={`${e.id}-title`} />
          <Body e={e} />
          <div className="mt-10" data-reveal>
            <p className="font-label text-xs tracking-[0.24em] text-gold-ink uppercase">You might prepare</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {dishes.map((d) => (
                <li key={d} className="border border-palm/25 px-4 py-2 font-display text-lg text-palm italic">
                  {d}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">Examples only — dishes vary with the season and are confirmed in advance.</p>
          </div>
          <Details e={e} />
          <div className="mt-10" data-reveal>
            {e.options.map((o) => (
              <ExperienceInquiryButton key={o.activity} activity={o.activity} label="Join a Village Kitchen" />
            ))}
          </div>
        </div>
      </div>
      <div className="container-grove mt-16 md:mt-24">
        <Frame image={e.images[1]} illustrative sizes="(min-width: 1440px) 1312px, 100vw" className="aspect-[4/3] sm:aspect-[21/9]" parallax={6} />
      </div>
    </section>
  );
}

/* ── Scene 6: Coconut harvest — seasonal ── */
function CoconutScene({ e }: { e: Experience }) {
  return (
    <section id={e.id} className="scroll-mt-24 bg-sand/60 py-24 md:py-36" aria-labelledby={`${e.id}-title`}>
      <div className="container-grove grid items-center gap-14 lg:grid-cols-12">
        <div className="lg:order-2 lg:col-span-7 lg:col-start-6">
          <Frame image={e.images[0]} illustrative sizes="(min-width: 1024px) 56vw, 92vw" className="aspect-[3/2]" mask />
        </div>
        <div className="lg:order-1 lg:col-span-4 lg:col-start-1">
          {e.seasonal && (
            <p className="mb-8 inline-flex items-center gap-3 border border-gold px-4 py-2 font-label text-[0.72rem] tracking-[0.2em] text-gold-ink uppercase" data-reveal>
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-gold" />
              {e.seasonal}
            </p>
          )}
          <Heading e={e} id={`${e.id}-title`} />
          <Body e={e} />
          <Details e={e} />
          <div className="mt-10" data-reveal>
            {e.options.map((o) => (
              <ExperienceInquiryButton key={o.activity} activity={o.activity} label="Ask About the Harvest" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const scenes: Record<string, (p: { e: Experience }) => React.ReactNode> = {
  "ayurvedic-wellness": AyurvedaScene,
  "yoga-in-nature": YogaScene,
  "paddy-field-walks": PaddyScene,
  "village-cooking": CookingScene,
  "coconut-harvest": CoconutScene,
};

export default function ExperiencesPage() {
  return (
    <>
      <JsonLd data={pageJsonLd({ path: "/experiences", name: TITLE, description: DESCRIPTION, image: "/og/og-experiences.jpg", crumbs: [{ name: "Home", path: "/" }, { name: "Experiences", path: "/experiences" }], extra: [experiencesItemList()] })} />

      {/* ── Scene 1: Introduction ── */}
      <section className="relative flex min-h-[calc(100svh-4.75rem)] md:min-h-[calc(100svh-5.5rem)]" aria-labelledby="exp-hero-title">
        <div data-hero-frame className="absolute inset-0 overflow-hidden bg-palm-950">
          <div data-hero-media className="absolute inset-0">
            <Img
              src={experienceHero.src}
              mobileSrc="/img/hero/hero-paddy-portrait"
              alt={experienceHero.alt}
              fill
              priority
              sizes="100vw"
              placeholder={experienceHero.blurDataURL ? "blur" : "empty"}
              blurDataURL={experienceHero.blurDataURL}
              className="object-cover"
              style={{ objectPosition: "40% 60%" }}
            />
          </div>
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgba(23,38,31,0.9)_0%,rgba(23,38,31,0.5)_50%,rgba(23,38,31,0.1)_85%)] md:bg-[linear-gradient(to_top,rgba(23,38,31,0.85)_0%,rgba(23,38,31,0.5)_42%,rgba(23,38,31,0.05)_72%)]" />
          <span className="illustrative-tag absolute top-4 right-4 md:top-8 md:right-8" aria-hidden="true">
            Illustrative
          </span>
        </div>
        <div data-hero-copy className="hero-copy on-dark container-grove relative z-10 mt-auto pt-28 pb-16 sm:pb-20">
          <h1 id="exp-hero-title">
            <span className="eyebrow">Experiences near {site.location.area} · Discover Sri Lanka, Naturally</span>
            <span className="sr-only"> — </span>
            <span className="block display mt-6 text-[2.9rem] leading-[0.95] xs:text-[3.4rem] sm:text-7xl lg:text-[7.5rem]">
            Beyond <em>the stay</em>
          </span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ivory/90">
            Discover moments rooted in nature, culture and tradition — arranged privately, at your pace.
          </p>
        </div>
      </section>

      {/* ── Index ── */}
      <nav aria-label="Experiences" className="border-b border-palm/12 bg-ivory">
        <ol className="container-grove flex snap-x gap-8 overflow-x-auto py-6 [scrollbar-width:none] md:justify-between">
          {experiences.map((e) => (
            <li key={e.id} className="shrink-0 snap-start">
              <a href={`#${e.id}`} className="group flex items-baseline gap-3 py-2">
                <span className="font-label text-xs tracking-[0.2em] text-gold-ink">{e.number}</span>
                <span className="font-display text-xl text-palm transition-colors group-hover:text-palm-700">
                  <span className="link-underline bg-[length:0%_1px] group-hover:bg-[length:100%_1px]">{e.title}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <section className="py-20 md:py-28" aria-label="About these experiences">
        <div className="container-grove grid gap-8 md:grid-cols-12">
          <p className="display text-3xl sm:text-4xl md:col-span-7" data-reveal>
            More than a place to stay — a gentle way into Sri Lankan <em>wellness, village life, food and landscape.</em>
          </p>
          <p className="text-muted md:col-span-4 md:col-start-9" data-reveal>
            Every experience is optional and arranged on request with local providers for guests staying at{" "}
            <Link href="/villa" className="link-underline text-palm">
              Jay Ville Grove
            </Link>
            , our private villa in {site.location.area}. Availability, timing and any charges are confirmed with you personally
            before anything is booked.
          </p>
        </div>
      </section>

      {experiences.map((e) => {
        const Scene = scenes[e.id];
        return Scene ? <Scene key={e.id} e={e} /> : null;
      })}

      {/* ── Scene 7: Personalise ── */}
      <section id="plan" className="on-dark scroll-mt-24 bg-palm-950 py-24 text-ivory md:py-36" aria-labelledby="plan-title">
        <div className="container-grove grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="eyebrow" data-reveal>
              Personalise Your Stay
            </p>
            <h2 id="plan-title" className="display mt-6 text-[2.7rem] sm:text-6xl" data-reveal>
              Which experiences <em>call to you?</em>
            </h2>
            <p className="lede mt-7 max-w-md" data-reveal>
              Choose as many as you like — or none at all. We will carry your choices into the inquiry form, then reply personally
              with what can be arranged for your dates.
            </p>
            <p className="mt-6 text-sm text-ivory/70" data-reveal>
              The coconut harvest is {site.experiences["coconut-harvest"].approximateCycle} and cannot be guaranteed for any stay.
            </p>
          </div>
          <div className="lg:col-span-6 lg:col-start-7" data-reveal>
            <ExperiencePlanner />
          </div>
        </div>
      </section>

      <section className="py-14" aria-label="About the images on this page">
        <p className="container-grove max-w-3xl text-sm leading-relaxed text-muted">
          Images on this page marked “Illustrative” were created with AI to suggest each experience. They are not photographs of
          activities at Jay Ville Grove, and actual settings, providers and dishes will differ. Have a question?{" "}
          <Link href="/questions#experiences" className="link-underline text-palm">
            See the Q&amp;A
          </Link>
          .
        </p>
      </section>
    </>
  );
}
