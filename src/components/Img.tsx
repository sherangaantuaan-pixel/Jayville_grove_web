import { getImageProps, type ImageProps } from "next/image";
import widths from "@/lib/image-widths.json";

/**
 * Drop-in replacement for next/image that serves pre-generated AVIF (with a WebP fallback)
 * through a <picture> element. Every file already exists in /public/img — nothing is
 * converted at request time. Works in server and client components.
 */
const pick = (width: number) => widths.find((w) => w >= width) ?? widths[widths.length - 1];
const avifLoader = ({ src, width }: { src: string; width: number }) => `${src}-${pick(width)}.avif`;
const webpLoader = ({ src, width }: { src: string; width: number }) => `${src}-${pick(width)}.webp`;

type Props = Omit<ImageProps, "src" | "loader"> & {
  src: string;
  /** Optional art-directed crop (e.g. portrait) used on phones (≤767px wide), always full width. */
  mobileSrc?: string;
  /** `sizes` for the phone crop. Default 67vw; raise it where the crop must match a sharper desktop file. */
  mobileSizes?: string;
  [dataAttr: `data-${string}`]: string | undefined;
};

const MOBILE = "(max-width: 767px)";
const MOBILE_SIZES = "67vw";

export default function Img({ placeholder, blurDataURL, priority, style, mobileSrc, mobileSizes = MOBILE_SIZES, ...rest }: Props) {
  if (!rest.src.startsWith("/img/")) throw new Error(`Img expects a pre-generated /img/… source, got ${rest.src}`);
  // Next 16's getImageProps no longer maps `priority` to fetch hints, so set them explicitly:
  // priority images load eagerly at high priority; everything else is lazy.
  const hints = priority ? { loading: "eager" as const, fetchPriority: "high" as const } : { loading: rest.loading ?? ("lazy" as const) };
  const common = { ...rest, ...hints, quality: 75 } as ImageProps;
  const { props: webp } = getImageProps({ ...common, loader: webpLoader });
  const { props: avif } = getImageProps({ ...common, loader: avifLoader });
  const mobile = mobileSrc
    ? {
        // 67vw ≈ caps phone hero density at ~2× (3× screens get 2×-quality files: visually identical, half the bytes).
        avif: getImageProps({ ...common, src: mobileSrc, sizes: mobileSizes, loader: avifLoader }).props,
        webp: getImageProps({ ...common, src: mobileSrc, sizes: mobileSizes, loader: webpLoader }).props,
      }
    : null;

  // No <link rel=preload>: React would also replay it for every prefetched route, downloading other
  // pages' hero images. Priority images are eager + fetchpriority="high" in the HTML instead, which the
  // browser's preload scanner picks up immediately.

  // Blur placeholder painted behind the image (photos are opaque, so it is never visible once loaded).
  const blurStyle =
    placeholder === "blur" && blurDataURL
      ? { backgroundImage: `url("${blurDataURL}")`, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }
      : undefined;

  return (
    <picture>
      {mobile && <source media={MOBILE} type="image/avif" srcSet={mobile.avif.srcSet} sizes={mobile.avif.sizes} />}
      {mobile && <source media={MOBILE} type="image/webp" srcSet={mobile.webp.srcSet} sizes={mobile.webp.sizes} />}
      <source type="image/avif" srcSet={avif.srcSet} sizes={avif.sizes} />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt is passed through props */}
      <img {...webp} style={{ ...webp.style, ...blurStyle, ...style }} />
    </picture>
  );
}
