import Link from "next/link";
import { site } from "@/config/site";
import { ArrowRight } from "./ui";

/**
 * The villa's barbecue, hopper station and koththu station.
 * Typographic by design: no AI imagery is used for real property features.
 * Add real photographs later if available.
 */
export default function FoodStations({ tone = "dark", id = "outdoor-dining" }: { tone?: "dark" | "light"; id?: string }) {
  const dark = tone === "dark";
  const { items, arrangement } = site.foodStations;
  return (
    <section
      id={id}
      className={`scroll-mt-24 py-24 md:py-32 ${dark ? "on-dark bg-palm text-ivory" : "bg-sand/50"}`}
      aria-labelledby={`${id}-title`}
    >
      <div className="container-grove">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="eyebrow" data-reveal>
              Outdoor Dining
            </p>
            <h2 id={`${id}-title`} className="display mt-6 text-[2.5rem] sm:text-5xl lg:text-6xl" data-reveal>
              A barbecue, fresh hoppers <em>&amp; the clatter of koththu</em>
            </h2>
          </div>
          <p className={`lg:col-span-4 lg:col-start-9 ${dark ? "lede" : "leading-relaxed text-muted"}`} data-reveal>
            Alongside the pool and gardens, the villa has its own barbecue and dedicated hopper and koththu stations — the
            flavours of a Sri Lankan evening, right at home.
          </p>
        </div>

        <ol className={`mt-14 grid gap-px md:grid-cols-3 ${dark ? "bg-ivory/15" : "bg-gold/40"}`}>
          {items.map((item, i) => (
            <li key={item.id} className={`flex flex-col p-7 sm:p-9 ${dark ? "bg-palm" : "bg-ivory"}`} data-reveal>
              <span className={`font-label text-xs tracking-[0.22em] ${dark ? "text-gold-soft" : "text-gold-ink"}`}>0{i + 1}</span>
              <h3 className={`mt-4 font-display text-3xl sm:text-[2.1rem] ${dark ? "text-ivory" : "text-palm"}`}>{item.name}</h3>
              <p className={`mt-4 leading-relaxed ${dark ? "text-ivory/80" : "text-muted"}`}>{item.description}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between" data-reveal>
          <p className={`max-w-xl text-sm leading-relaxed ${dark ? "text-ivory/75" : "text-muted"}`}>
            {arrangement ?? "Ask us how the barbecue and the hopper and koththu stations can be used or arranged during your stay."}
          </p>
          <Link href="/inquiries#inquiry-form" className={`btn shrink-0 ${dark ? "btn-ivory" : "btn-primary"}`}>
            Ask About Outdoor Dining <ArrowRight />
          </Link>
        </div>
      </div>
    </section>
  );
}
