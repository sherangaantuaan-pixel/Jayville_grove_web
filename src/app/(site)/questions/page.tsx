import Link from "next/link";
import { faq } from "@/data/faq";
import { site } from "@/config/site";
import { pageJsonLd, pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/inquiry";
import JsonLd from "@/components/JsonLd";
import { InquiryBand } from "@/components/ui";

const TITLE = "Villa Q&A — Private Villa near Colombo";
const DESCRIPTION =
  "Jay Ville Grove Q&A: en-suite rooms, Wi-Fi, kitchen, cook and housekeeping on request, check-in times, pool, parking, and drive times to Colombo and the airport.";

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/questions" });

export default function QuestionsPage() {
  const questions = faq.flatMap((g) =>
    g.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  );
  return (
    <>
      <JsonLd
        data={pageJsonLd({
          path: "/questions",
          name: TITLE,
          description: DESCRIPTION,
          type: ["WebPage", "FAQPage"],
          crumbs: [{ name: "Home", path: "/" }, { name: "Questions & Answers", path: "/questions" }],
          mainEntity: questions,
        })}
      />
      <section className="pt-16 pb-12 md:pt-24 md:pb-16" aria-labelledby="qa-title">
        <div className="container-grove grid gap-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <h1 id="qa-title">
              <span className="eyebrow">Questions &amp; Answers · Private Villa near Colombo</span>
              <span className="sr-only"> — </span>
              <span className="block display mt-6 text-[3rem] sm:text-7xl lg:text-[5.5rem]">
              Good <em>to know</em>
            </span>
            </h1>
          </div>
          <p className="lede text-muted md:col-span-4 md:col-start-9">
            The essentials about the villa, inquiries and experiences. Anything else, simply{" "}
            <a href={`mailto:${site.contact.email}`} className="link-underline text-palm">
              ask us
            </a>
            .
          </p>
        </div>
        <p className="container-grove mt-8 text-sm text-muted">
          Last updated <time dateTime={site.seo.contentUpdated}>{formatDate(site.seo.contentUpdated)}</time>
        </p>
      </section>

      <section className="pb-24 md:pb-32">
        <div className="container-grove grid gap-12 lg:grid-cols-12">
          <nav aria-label="Topics" className="lg:col-span-3">
            <ul className="flex flex-wrap gap-2 lg:sticky lg:top-32 lg:flex-col lg:gap-1">
              {faq.map((g) => (
                <li key={g.id}>
                  <a
                    href={`#${g.id}`}
                    className="inline-flex min-h-11 items-center border border-palm/20 px-4 text-sm text-palm transition-colors hover:border-palm lg:border-0 lg:px-0 lg:font-label lg:text-xs lg:tracking-[0.2em] lg:uppercase"
                  >
                    {g.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="space-y-16 lg:col-span-8 lg:col-start-5">
            {faq.map((g) => (
              <section key={g.id} id={g.id} className="scroll-mt-28" aria-labelledby={`${g.id}-h`}>
                <h2 id={`${g.id}-h`} className="display text-3xl sm:text-4xl" data-reveal>
                  {g.title}
                </h2>
                <div className="mt-6 border-t border-palm/15">
                  {g.items.map((item) => (
                    <details key={item.q} className="group border-b border-palm/15">
                      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-lg text-ink [&::-webkit-details-marker]:hidden">
                        <span>{item.q}</span>
                        <span
                          aria-hidden="true"
                          className="relative flex h-8 w-8 shrink-0 items-center justify-center border border-gold/70 text-gold-ink transition-transform duration-500 group-open:rotate-45"
                        >
                          +
                        </span>
                      </summary>
                      <p className="max-w-2xl pb-7 leading-relaxed text-muted">{item.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            ))}
            <p className="text-sm text-muted">
              Still wondering about something?{" "}
              <Link href="/inquiries" className="link-underline text-palm">
                Send us an inquiry
              </Link>{" "}
              or view our{" "}
              <a href={site.googleProfileUrl} target="_blank" rel="noopener noreferrer" className="link-underline text-palm">
                Google profile<span className="sr-only"> (opens in a new tab)</span>
              </a>
              .
            </p>
          </div>
        </div>
      </section>
      <InquiryBand />
    </>
  );
}
