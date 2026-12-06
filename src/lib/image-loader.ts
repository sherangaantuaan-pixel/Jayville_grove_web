import widths from "./image-widths.json";

/**
 * Custom next/image loader. Every image under /img/… is pre-generated at build time
 * (scripts/prepare-images.mjs) as `<name>-<width>.webp` for each width in image-widths.json,
 * so requests are served as static files — no on-demand conversion, fully CDN-cacheable.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  if (!src.startsWith("/img/")) return src;
  const w = widths.find((x) => x >= width) ?? widths[widths.length - 1];
  return `${src}-${w}.webp`;
}

/** Absolute-path URL of a pre-generated variant (for structured data, sitemaps, previews). */
export function imgUrl(src: string, width = 1920) {
  return imageLoader({ src, width });
}
