import { galleryCategories, galleryOrder, photo } from "@/data/photos";
import { ids, pageJsonLd, pageMetadata } from "@/lib/seo";
import Gallery from "@/components/gallery/Gallery";
import JsonLd from "@/components/JsonLd";
import { InquiryBand } from "@/components/ui";
import { site } from "@/config/site";
import { numberWord } from "@/lib/format";
import { imgUrl } from "@/lib/image-loader";

const TITLE = "Villa Photos — Private Pool Villa in Gampaha";
const DESCRIPTION = `Photographs of Jay Ville Grove in Gampaha, Sri Lanka: the private pool and palm gardens, light-filled living and dining rooms, ${numberWord(site.stay.bedrooms)} bedrooms and ${numberWord(site.stay.bathrooms)} bathrooms.`;

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/gallery" });

export default function GalleryPage() {
  const ordered = galleryOrder.map(photo);
  const gallery = {
    "@type": "ImageGallery",
    "@id": `${new URL("/gallery", site.url).toString()}#gallery`,
    name: `${site.name} — villa photographs`,
    about: { "@id": ids.lodging() },
    image: ordered.map((p) => ({
      "@type": "ImageObject",
      contentUrl: new URL(imgUrl(p.src, 2400), site.url).toString(),
      thumbnailUrl: new URL(imgUrl(p.src, 640), site.url).toString(),
      name: p.alt,
      description: p.alt,
      width: p.width,
      height: p.height,
      creditText: site.name,
      creator: { "@id": ids.lodging() },
      copyrightNotice: `© ${site.name}`,
      contentLocation: { "@type": "Place", name: `${site.name}, ${site.location.area}, ${site.location.country}` },
    })),
  };
  return (
    <>
      <JsonLd
        data={pageJsonLd({
          path: "/gallery",
          name: TITLE,
          description: DESCRIPTION,
          type: "CollectionPage",
          crumbs: [{ name: "Home", path: "/" }, { name: "Gallery", path: "/gallery" }],
          mainEntity: gallery,
        })}
      />
      <section className="pt-16 pb-24 md:pt-24 md:pb-32" aria-labelledby="gallery-title">
        <div className="container-grove">
          <div className="grid gap-10 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <h1 id="gallery-title">
                <span className="eyebrow">Photos · Private Pool Villa in {site.location.area}, {site.location.country}</span>
                <span className="sr-only"> — </span>
                <span className="block display mt-6 text-[3rem] sm:text-7xl lg:text-[5.5rem]">
                The villa, <em>in detail</em>
              </span>
              </h1>
            </div>
            <p className="lede text-muted md:col-span-4 md:col-start-9">
              Every photograph here was taken at Jay Ville Grove — by day in the garden, and by lamplight inside. A private{" "}
              {numberWord(site.stay.bedrooms)}-bedroom pool villa in {site.location.area}, {site.area.district.name}, about 35 minutes from
              the airport and 45 minutes from Colombo.
            </p>
          </div>
          <div className="mt-14">
            <Gallery photos={ordered} filters={galleryCategories} />
          </div>
        </div>
      </section>
      <InquiryBand />
    </>
  );
}
