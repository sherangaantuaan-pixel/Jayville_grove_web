import type { Metadata } from "next";
import { site } from "@/config/site";
import { photo } from "@/data/photos";
import { experiences, activities } from "@/data/experiences";
import { imgUrl } from "@/lib/image-loader";

const abs = (path: string) => new URL(path, site.url).toString();

/** Alt text for the link-preview image (the villa and pool at an angle). */
export const SHARE_IMAGE_ALT = "Jay Ville Grove — the villa and its private pool among coconut palms in Gampaha, Sri Lanka";

export const ids = {
  website: () => abs("/#website"),
  lodging: () => abs("/#lodging"),
  villa: () => abs("/#villa"),
  page: (path: string) => `${abs(path)}#webpage`,
};

export function pageMetadata({
  title,
  description,
  path,
  image = "/og/og-home.jpg",
  imageAlt = SHARE_IMAGE_ALT,
  socialTitle,
  socialDescription,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  /** Title shown in WhatsApp / Facebook / LinkedIn link previews (defaults to "<title> · Jay Ville Grove"). */
  socialTitle?: string;
  /** Description shown in link previews (defaults to the page description). */
  socialDescription?: string;
}): Metadata {
  const ogTitle = socialTitle ?? `${title} · ${site.name}`;
  const ogDescription = socialDescription ?? description;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      url: path,
      type: "website",
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt }],
    },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription, images: [{ url: image, alt: imageAlt }] },
  };
}

/** Places the villa precisely in the world: town → district → province → country, each linked to Wikipedia. */
function placeGraph() {
  const a = site.area;
  return {
    "@type": "City",
    name: a.town.name,
    sameAs: a.town.url,
    containedInPlace: {
      "@type": "AdministrativeArea",
      name: a.district.name,
      sameAs: a.district.url,
      containedInPlace: {
        "@type": "AdministrativeArea",
        name: a.province.name,
        sameAs: a.province.url,
        containedInPlace: { "@type": "Country", name: a.country.name, sameAs: a.country.url },
      },
    },
  };
}

/**
 * Site-wide entity graph — WebSite, the LodgingBusiness and the villa (House).
 * Verified facts only: no ratings, reviews, prices or coordinates unless configured.
 */
export function siteGraph() {
  const loc = site.location;
  const amenities = site.amenities.map((a) => ({ "@type": "LocationFeatureSpecification", name: a.label, value: true }));
  const sameAs = [site.googleProfileUrl, site.listings.bookingCom, site.listings.airbnb, ...Object.values(site.social)].filter(Boolean);
  const contactPoint = [
    ...site.contact.whatsapp.map((w) => ({
      "@type": "ContactPoint",
      contactType: "reservations",
      name: `WhatsApp — ${w.role} (${w.country})`,
      telephone: `+${w.number}`,
      url: `https://wa.me/${w.number}`,
      availableLanguage: ["English"],
    })),
    { "@type": "ContactPoint", contactType: "reservations", email: site.contact.email, availableLanguage: ["English"] },
  ];
  const images = ["pool-lawn-palms", "exterior-villa-pool-terrace", "living-day-wide", "bedroom-velvet-blue", "bathroom-tropical-wide"].map(
    (s) => abs(imgUrl(photo(s).src)),
  );

  const lodging: Record<string, unknown> = {
    "@type": "LodgingBusiness",
    "@id": ids.lodging(),
    name: site.name,
    alternateName: "Jay Ville Grove Villa",
    slogan: site.tagline,
    description: site.description,
    url: abs("/"),
    email: site.contact.email,
    ...(site.contact.whatsapp[0] ? { telephone: `+${site.contact.whatsapp[0].number}` } : {}),
    contactPoint,
    logo: { "@type": "ImageObject", url: abs("/brand/jay-ville-grove-logo.jpg") },
    image: images,
    address: {
      "@type": "PostalAddress",
      ...(loc.streetAddress ? { streetAddress: loc.streetAddress } : {}),
      ...(loc.postalCode ? { postalCode: loc.postalCode } : {}),
      addressLocality: loc.area,
      addressRegion: loc.region,
      addressCountry: loc.countryCode,
    },
    containedInPlace: placeGraph(),
    numberOfRooms: site.stay.bedrooms,
    amenityFeature: amenities,
    containsPlace: { "@id": ids.villa() },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Optional Sri Lankan experiences (arranged on request, subject to availability)",
      itemListElement: activities
        .filter((a) => site.experiences[a.id].available)
        .map((a) => ({
          "@type": "Offer",
          availability: "https://schema.org/LimitedAvailability",
          itemOffered: { "@type": "Service", name: a.label, provider: { "@id": ids.lodging() } },
        })),
    },
    hasMap: site.googleProfileUrl,
    additionalProperty: site.travel.items.map((t) => ({ "@type": "PropertyValue", name: `Approximate drive to ${t.place}`, value: t.long })),
    knowsAbout: ["Sri Lankan hospitality", "Ayurveda", "Sri Lankan cuisine", "Hoppers (appa)", "Koththu roti", "Paddy farming"],
    sameAs,
  };
  if (loc.geo) lodging.geo = { "@type": "GeoCoordinates", ...loc.geo };
  if (site.contact.phone) lodging.telephone = site.contact.phone;
  if (site.stay.checkInTime) lodging.checkinTime = site.stay.checkInTime;
  if (site.stay.checkOutTime) lodging.checkoutTime = site.stay.checkOutTime;
  lodging.audience = { "@type": "Audience", audienceType: "Families, groups of friends and couples" };
  lodging.areaServed = [site.area.district.name, site.area.province.name, "Colombo", "Bandaranaike International Airport"];

  const villa: Record<string, unknown> = {
    "@type": "House",
    "@id": ids.villa(),
    name: `${site.name} — private villa`,
    description: `A private ${site.stay.bedrooms}-bedroom villa in ${loc.area}, ${site.area.district.name}, ${loc.region}, ${loc.country}: every bedroom air-conditioned with its own attached bathroom, a powder room, Wi-Fi throughout, smart TV, a fully equipped kitchen, laundry, a private swimming pool, plenty of parking, a barbecue and hopper and koththu stations, set among coconut palms.`,
    numberOfBedrooms: site.stay.bedrooms,
    numberOfFullBathrooms: site.stay.bathrooms,
    numberOfPartialBathrooms: site.stay.powderRooms,
    numberOfBathroomsTotal: site.stay.bathrooms + site.stay.powderRooms,
    numberOfRooms: site.stay.bedrooms,
    amenityFeature: amenities,
    containedInPlace: { "@id": ids.lodging() },
    image: images,
  };
  if (site.stay.maxGuests) villa.occupancy = { "@type": "QuantitativeValue", maxValue: site.stay.maxGuests };

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": ids.website(),
        url: abs("/"),
        name: site.name,
        alternateName: "Jay Ville Grove Gampaha",
        description: site.description,
        inLanguage: "en",
        publisher: { "@id": ids.lodging() },
      },
      lodging,
      villa,
    ],
  };
}

/** Per-page WebPage + breadcrumb, linked to the site graph. */
export function pageJsonLd({
  path,
  name,
  description,
  image,
  crumbs,
  type = "WebPage",
  extra,
  mainEntity,
}: {
  path: string;
  name: string;
  description: string;
  image?: string;
  crumbs?: { name: string; path: string }[];
  type?: string | string[];
  extra?: Record<string, unknown>[];
  mainEntity?: unknown;
}) {
  const page: Record<string, unknown> = {
    "@type": type,
    "@id": ids.page(path),
    url: abs(path),
    name,
    description,
    inLanguage: "en",
    isPartOf: { "@id": ids.website() },
    about: { "@id": ids.lodging() },
    dateModified: site.seo.contentUpdated,
    ...(image ? { primaryImageOfPage: { "@type": "ImageObject", url: abs(image) } } : {}),
    ...(mainEntity ? { mainEntity } : {}),
  };
  const graph: Record<string, unknown>[] = [page];
  if (crumbs?.length) {
    const crumbId = `${abs(path)}#breadcrumb`;
    page.breadcrumb = { "@id": crumbId };
    graph.push({
      "@type": "BreadcrumbList",
      "@id": crumbId,
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: abs(c.path) })),
    });
  }
  if (extra) graph.push(...extra);
  return { "@context": "https://schema.org", "@graph": graph };
}

/** Experiences as an ItemList of services (no prices; availability confirmed on request). */
export function experiencesItemList() {
  return {
    "@type": "ItemList",
    "@id": `${abs("/experiences")}#list`,
    name: "Experiences at Jay Ville Grove",
    itemListElement: experiences.map((e, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: abs(`/experiences#${e.id}`),
      item: {
        "@type": "Service",
        name: e.title,
        description: `${e.intro} ${e.seasonal ? `${e.seasonal}.` : "Arranged on request, subject to availability."}`,
        provider: { "@id": ids.lodging() },
        areaServed: { "@type": "AdministrativeArea", name: site.area.district.name, sameAs: site.area.district.url },
      },
    })),
  };
}
