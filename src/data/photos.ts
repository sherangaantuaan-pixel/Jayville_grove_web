import manifest from "./photo-manifest.json";
import meta from "./photo-meta.generated.json";

export type PhotoCategory = "exterior" | "pool" | "garden" | "living" | "dining" | "kitchen" | "bedroom" | "bathroom" | "details";

export type Photo = {
  slug: string;
  src: string;
  alt: string;
  category: PhotoCategory;
  width: number;
  height: number;
  blurDataURL: string;
  position: string;
  orientation: "landscape" | "portrait";
};

const metaMap = meta as Record<string, { width: number; height: number; blurDataURL: string }>;

export const photos: Photo[] = manifest.photos.map((p) => {
  const m = metaMap[p.slug];
  if (!m) throw new Error(`Missing generated metadata for ${p.slug}. Run \`npm run images\`.`);
  return {
    slug: p.slug,
    src: `/img/villa/${p.slug}`,
    alt: p.alt,
    category: p.category as PhotoCategory,
    width: m.width,
    height: m.height,
    blurDataURL: m.blurDataURL,
    position: p.position,
    orientation: p.orientation as Photo["orientation"],
  };
});

const bySlug = new Map(photos.map((p) => [p.slug, p]));

export function photo(slug: string): Photo {
  const p = bySlug.get(slug);
  if (!p) throw new Error(`Unknown photo: ${slug}`);
  return p;
}

export const galleryCategories: { key: "all" | PhotoCategory[]; id: string; label: string }[] = [
  { id: "all", key: "all", label: "All" },
  { id: "outdoors", key: ["exterior", "pool", "garden"], label: "Pool & Gardens" },
  { id: "living", key: ["living", "dining", "kitchen", "details"], label: "Living & Dining" },
  { id: "bedrooms", key: ["bedroom"], label: "Bedrooms" },
  { id: "bathrooms", key: ["bathroom"], label: "Bathrooms" },
];

/** Curated gallery order — daylight and exterior first, then interiors. */
export const galleryOrder = [
  "pool-lawn-palms",
  "exterior-villa-pool-terrace",
  "veranda-pool-view",
  "living-day-wide",
  "bedroom-velvet-blue",
  "garden-entrance-gate",
  "pool-garden-edge",
  "exterior-villa-courtyard",
  "garden-driveway",
  "living-day-lounge",
  "living-day-kitchen-view",
  "living-day-media-wall",
  "dining-evening-portrait",
  "kitchen-island-pendants",
  "bathroom-tropical-wide",
  "bathroom-marble",
  "bathroom-stone-wood",
  "bathroom-glass-shower",
  "bedroom-agate-wide",
  "bedroom-crimson-throw",
  "detail-orchid-hallway",
  "bathroom-tropical-vanity",
  "living-evening-lounge",
  "dining-evening-artwork",
  "kitchen-lounge-chandelier",
  "bedroom-agate-headboard",
  "bathroom-tropical-shower",
  "bathroom-marble-vanity",
  "kitchen-evening-open-plan",
  "living-evening-doorway",
  "living-evening-media-wall",
  "living-evening-chandelier",
  "bedroom-evening-botanical-runner",
  "bedroom-evening-garden-door",
  "bedroom-agate-portrait",
  "bedroom-crimson-throw-angle",
  "bathroom-pebble-mirror",
  "kitchen-breakfast-bar",
];
