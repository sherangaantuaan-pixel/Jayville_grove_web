import Img from "@/components/Img";
import Link from "next/link";
import type { Photo } from "@/data/photos";
import type { IllustrativeImage } from "@/data/experiences";
import { site } from "@/config/site";
import { BOOK_HREF } from "@/config/features";
import { buildWhatsAppUrl } from "@/lib/inquiry";
import { whatsappLines } from "@/lib/whatsapp";

type AnyImage = (Photo | IllustrativeImage) & { position?: string };

export function Frame({
  image,
  sizes,
  className = "",
  mask = false,
  parallax,
  priority = false,
  illustrative = false,
  quality,
}: {
  image: AnyImage;
  sizes: string;
  className?: string;
  mask?: boolean;
  parallax?: number;
  priority?: boolean;
  illustrative?: boolean;
  quality?: number;
}) {
  return (
    <figure
      className={`${/\babsolute\b/.test(className) ? "" : "relative"} overflow-hidden bg-sand ${className}`}
      data-reveal-mask={mask ? "" : undefined}
      data-parallax={parallax ? String(parallax) : undefined}
    >
      <Img
        src={image.src}
        alt={image.alt}
        fill
        sizes={sizes}
        priority={priority}
        quality={quality}
        placeholder={image.blurDataURL ? "blur" : "empty"}
        blurDataURL={image.blurDataURL}
        style={{ objectPosition: image.position ?? "50% 50%" }}
        className="object-cover"
      />
      {illustrative && (
        <figcaption className="illustrative-tag absolute bottom-3 left-3 z-10" aria-hidden="true">
          Illustrative
        </figcaption>
      )}
    </figure>
  );
}

export function SectionIntro({
  eyebrow,
  title,
  children,
  align = "left",
  as: Tag = "h2",
  className = "",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  align?: "left" | "center";
  as?: "h1" | "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={`${align === "center" ? "mx-auto text-center" : ""} ${className}`}>
      {eyebrow && (
        <p className={`eyebrow ${align === "center" ? "justify-center" : ""}`} data-reveal>
          {eyebrow}
        </p>
      )}
      <Tag className="display mt-6 text-[2.6rem] sm:text-5xl lg:text-[4.25rem]" data-reveal>
        {title}
      </Tag>
      {children && (
        <div className={`lede mt-7 max-w-2xl ${align === "center" ? "mx-auto" : ""}`} data-reveal>
          {children}
        </div>
      )}
    </div>
  );
}

export function ArrowRight({ className = "h-3 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 12" fill="none" aria-hidden="true" className={className}>
      <path d="M0 6h18M13 1l5 5-5 5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

/** Closing invitation used across pages. */
export function InquiryBand({
  title = (
    <>
      Plan your stay at <em>Jay Ville Grove</em>
    </>
  ),
  text = "Share your dates and the experiences that interest you. We will reply personally with availability and details — by WhatsApp or email, whichever you prefer.",
}: {
  title?: React.ReactNode;
  text?: string;
}) {
  return (
    <section className="on-dark relative overflow-hidden bg-palm py-24 md:py-32" aria-labelledby="inquiry-band-title">
      <div className="container-grove relative grid items-end gap-12 md:grid-cols-12">
        <div className="md:col-span-7">
          <p className="eyebrow" data-reveal>
            Inquiries
          </p>
          <h2 id="inquiry-band-title" className="display mt-6 text-[2.6rem] sm:text-5xl lg:text-6xl" data-reveal>
            {title}
          </h2>
          <p className="lede mt-7 max-w-xl" data-reveal>
            {text}
          </p>
        </div>
        <div className="flex flex-col gap-3 md:col-span-5 md:items-end" data-reveal>
          <Link href={BOOK_HREF} className="btn btn-ivory w-full md:w-auto">
            Book Your Stay <ArrowRight />
          </Link>
          <div className="flex w-full flex-col gap-3 sm:flex-row md:justify-end">
            {whatsappLines.map((w) => (
              <a
                key={w.number}
                href={buildWhatsAppUrl(w.number, "Hello Jay Ville Grove, I would like to check availability for a stay.")}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost-light"
              >
                WhatsApp · {w.role}
                <span className="sr-only"> ({w.display}, {w.country}; opens WhatsApp in a new tab)</span>
              </a>
            ))}
            <a href={`mailto:${site.contact.email}`} className="btn btn-ghost-light">
              Email Us
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
