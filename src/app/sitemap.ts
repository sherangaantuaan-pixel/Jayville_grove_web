import { BOOKING_SYSTEM_ON } from "@/config/features";
import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { galleryOrder, photo } from "@/data/photos";
import { experienceHero, experiences } from "@/data/experiences";
import { imgUrl } from "@/lib/image-loader";

const abs = (p: string) => new URL(p, site.url).toString();
/** Absolute URL of the 1920px pre-generated WebP for a logical image path. */
const img = (src: string) => abs(imgUrl(src, 1920));

/** Sitemap with image entries so the real villa photographs can be discovered in image search. */
export default function sitemap(): MetadataRoute.Sitemap {
  const updated = new Date(site.seo.contentUpdated);
  const villaImages = ["exterior-villa-pool-terrace", "exterior-villa-courtyard", "living-day-lounge", "bedroom-velvet-blue", "bathroom-marble", "pool-lawn-palms"].map(
    (s) => img(photo(s).src),
  );
  return [
    { url: abs("/"), lastModified: updated, changeFrequency: "monthly", priority: 1, images: [img("/img/hero/hero-pool-lawn"), img("/img/hero/hero-veranda")] },
    { url: abs("/villa"), lastModified: updated, changeFrequency: "monthly", priority: 0.9, images: villaImages },
    {
      url: abs("/experiences"),
      lastModified: updated,
      changeFrequency: "monthly",
      priority: 0.9,
      images: [img(experienceHero.src), ...experiences.flatMap((e) => e.images.map((i) => img(i.src)))],
    },
    { url: abs("/location"), lastModified: updated, changeFrequency: "monthly", priority: 0.9, images: [img("/img/hero/hero-pool-lawn"), img(photo("garden-entrance-gate").src)] },
    { url: abs("/gallery"), lastModified: updated, changeFrequency: "monthly", priority: 0.7, images: galleryOrder.map((s) => img(photo(s).src)) },
    ...(BOOKING_SYSTEM_ON ? [{ url: abs("/book"), lastModified: updated, changeFrequency: "weekly" as const, priority: 0.9 }] : []),
    { url: abs("/inquiries"), lastModified: updated, changeFrequency: "yearly", priority: 0.8 },
    { url: abs("/questions"), lastModified: updated, changeFrequency: "monthly", priority: 0.7 },
  ];
}
