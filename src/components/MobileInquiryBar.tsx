"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { BOOK_HREF } from "@/config/features";

/**
 * A quiet, phone-only "Book Your Stay" bar. It appears once the visitor has scrolled past the
 * first screen, steps aside near the footer, and is never shown on the Inquiries or booking pages.
 * Respects the iPhone home-indicator safe area.
 */
export default function MobileInquiryBar() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  const hidden = pathname.startsWith("/inquiries") || pathname.startsWith("/book");

  useEffect(() => {
    if (hidden) return;
    const footer = document.querySelector("footer");
    let footerVisible = false;
    const update = () => setShow(window.scrollY > window.innerHeight * 0.7 && !footerVisible);
    const io = new IntersectionObserver(([e]) => {
      footerVisible = e.isIntersecting;
      update();
    });
    if (footer) io.observe(footer);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [hidden, pathname]);

  if (hidden) return null;

  return (
    <div
      className={`on-dark fixed inset-x-0 bottom-0 z-40 border-t border-ivory/10 bg-palm-950/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md transition-transform duration-500 ease-[var(--ease-grove)] lg:hidden ${
        show ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
      aria-hidden={!show}
    >
      <div className="mx-auto flex max-w-xl items-center gap-3">
        <Link href={BOOK_HREF} className="btn btn-ivory min-h-12! flex-1 px-4! py-3!" tabIndex={show ? 0 : -1}>
          Book Your Stay
        </Link>
        <a
          href={`mailto:${site.contact.email}`}
          className="flex h-12 w-12 shrink-0 items-center justify-center border border-ivory/40 text-ivory"
          aria-label={`Email ${site.contact.email}`}
          tabIndex={show ? 0 : -1}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.4">
            <rect x="2.5" y="5" width="19" height="14" />
            <path d="M3 6l9 7 9-7" />
          </svg>
        </a>
      </div>
    </div>
  );
}
