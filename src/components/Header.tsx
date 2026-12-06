"use client";

import Link from "next/link";
import { BOOK_HREF } from "@/config/features";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { nav, site } from "@/config/site";
import { LogoMark } from "./Logo";

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [lastPath, setLastPath] = useState(pathname);

  // Close the mobile menu whenever the route changes.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = panel.current?.querySelector<HTMLElement>("a,button");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
      if (e.key === "Tab" && panel.current) {
        const items = Array.from(panel.current.querySelectorAll<HTMLElement>("a,button"));
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className={`sticky top-0 z-50 bg-ivory transition-shadow duration-500 ${scrolled ? "shadow-[0_1px_0_rgba(25,59,47,0.14)]" : ""}`}
    >
      <div className="container-grove flex h-[4.75rem] items-center justify-between gap-6 md:h-[5.5rem]">
        <Link href="/" className="group flex items-center gap-3" aria-label={`${site.name} — home`}>
          <LogoMark priority className="w-11 md:w-[3.25rem]" />
          <span className="flex flex-col leading-none">
            <span className="font-label text-[0.95rem] tracking-[0.2em] whitespace-nowrap text-palm uppercase md:text-[1.05rem] lg:text-[0.95rem] xl:text-[1.05rem]">Jay Ville Grove</span>
            <span className="mt-1.5 hidden font-label text-[0.6rem] tracking-[0.26em] whitespace-nowrap text-gold-ink uppercase sm:block lg:hidden xl:block">
              {site.location.area} · {site.location.country}
            </span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-5 xl:gap-9">
            {nav.slice(1).map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`relative py-2 font-label text-[0.74rem] tracking-[0.16em] whitespace-nowrap uppercase transition-colors xl:text-[0.8rem] xl:tracking-[0.2em] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-gold after:transition-transform after:duration-500 hover:text-palm ${
                    isActive(item.href) ? "text-palm after:scale-x-100" : "text-ink/80 after:scale-x-0 hover:after:scale-x-100"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <Link href={BOOK_HREF} className="btn btn-primary hidden min-h-11! px-5! py-2.5! whitespace-nowrap sm:inline-flex lg:px-4! xl:px-5!">
            Book Your Stay
          </Link>
          <button
            ref={menuButton}
            type="button"
            className="relative flex h-11 w-11 items-center justify-center lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
            <span aria-hidden="true" className="relative block h-3 w-7">
              <span
                className={`absolute left-0 block h-px w-7 bg-palm transition-transform duration-500 ${open ? "top-1.5 rotate-45" : "top-0"}`}
              />
              <span
                className={`absolute left-0 block h-px bg-palm transition-all duration-500 ${open ? "top-1.5 w-7 -rotate-45" : "top-3 w-5"}`}
              />
            </span>
          </button>
        </div>
      </div>

      <div
        id="mobile-menu"
        ref={panel}
        hidden={!open}
        className="fixed inset-x-0 top-[4.75rem] bottom-0 z-40 overflow-y-auto bg-palm text-ivory on-dark md:top-[5.5rem] lg:hidden"
      >
        <nav aria-label="Mobile" className="container-grove flex min-h-full flex-col justify-between py-10">
          <ul className="space-y-1">
            {nav.map((item, i) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className="flex items-baseline gap-5 border-b border-ivory/12 py-4 font-display text-[2.4rem] leading-none text-ivory"
                  onClick={() => setOpen(false)}
                >
                  <span className="font-label text-xs tracking-[0.2em] text-gold-soft">0{i + 1}</span>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-10 space-y-4">
            <Link href={BOOK_HREF} className="btn btn-ivory w-full" onClick={() => setOpen(false)}>
              Book Your Stay
            </Link>
            <Link href="/inquiries" className="btn btn-ghost-light w-full" onClick={() => setOpen(false)}>
              Send an Inquiry
            </Link>
            <a href={`mailto:${site.contact.email}`} className="block text-center text-sm text-ivory/80">
              {site.contact.email}
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
}
