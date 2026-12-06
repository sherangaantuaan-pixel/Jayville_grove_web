import Img from "@/components/Img";
import brand from "@/data/brand-meta.generated.json";

/**
 * The official logo is a flattened image on its own ivory ground. It is never
 * redrawn or cut out: on ivory surfaces it blends in (mix-blend: darken);
 * on dark surfaces it sits on an ivory plate. Served as pre-generated WebP.
 */
export function LogoMark({ className = "", priority = false }: { className?: string; priority?: boolean }) {
  return (
    <Img
      src="/img/brand/jay-ville-grove-mark"
      width={brand.mark.width}
      height={brand.mark.height}
      alt=""
      aria-hidden="true"
      priority={priority}
      sizes="64px"
      className={`logo-on-ivory h-auto ${className}`}
    />
  );
}

export function LogoFull({ className = "", sizes = "360px" }: { className?: string; sizes?: string }) {
  return (
    <Img
      src="/img/brand/jay-ville-grove-logo"
      width={brand.logo.width}
      height={brand.logo.height}
      alt="Jay Ville Grove — Nature, Heritage & Luxury Living"
      sizes={sizes}
      className={`logo-on-ivory h-auto ${className}`}
    />
  );
}
