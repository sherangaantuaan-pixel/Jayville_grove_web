"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Scroll motion, driven by data attributes so pages stay server-rendered.
 *
 *  data-reveal        fade + rise when entering the viewport          (CSS + IntersectionObserver)
 *  data-reveal-mask   architectural clip-path reveal with image settle (CSS + IntersectionObserver)
 *  data-parallax      gentle vertical drift of the child image        (GSAP, loaded when idle)
 *  data-hero-frame    inset frame opening to full-bleed on scroll     (GSAP, loaded when idle)
 *  data-hero-copy     hero text drifting up as the frame opens        (GSAP, loaded when idle)
 *
 * Reveals need no library, so content appears as soon as the page is interactive.
 * GSAP only enhances decorative effects and is never on the critical path.
 * A CSS failsafe (globals.css) shows everything if this script never runs.
 * Everything is skipped for prefers-reduced-motion.
 */
export default function Motion() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("motion-live");
    if (!("IntersectionObserver" in window)) {
      root.classList.remove("motion-ok");
      return;
    }

    // ── Image head start ────────────────────────────
    // Browsers start lazy images late (Safari/iPhone only a few hundred pixels ahead), so photos
    // could still be arriving as they scroll into view. Begin each download about one screen early.
    const early = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const img = e.target as HTMLImageElement;
          img.loading = "eager";
          early.unobserve(img);
        }
      },
      { rootMargin: "120% 0px 120% 0px" },
    );
    // Only after the images already on screen have arrived (max 2.5 s), so on a slow connection the
    // head start never competes with what the visitor is looking at.
    const firstScreen = [...document.querySelectorAll<HTMLImageElement>('main img[loading="eager"]')].filter((img) => !img.complete);
    let earlyStarted = false;
    const startEarly = () => {
      if (earlyStarted) return;
      earlyStarted = true;
      document.querySelectorAll<HTMLImageElement>('main img[loading="lazy"]').forEach((img) => early.observe(img));
    };
    let pendingFirst = firstScreen.length;
    if (!pendingFirst) startEarly();
    firstScreen.forEach((img) => {
      const one = () => --pendingFirst <= 0 && startEarly();
      img.addEventListener("load", one, { once: true });
      img.addEventListener("error", one, { once: true });
    });
    const earlyTimer = window.setTimeout(startEarly, 2500);

    if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      root.classList.remove("motion-ok");
      return () => {
        early.disconnect();
        window.clearTimeout(earlyTimer);
      };
    }
    root.classList.add("motion-ok");

    // ── Reveals ─────────────────────────────────────
    // Text fades in as it arrives on screen. Photographs are never hidden (see globals.css).
    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.style.transitionDelay = `${Math.min(i, 4) * 80}ms`;
          el.classList.add("is-in");
          io.unobserve(el);
          i++;
        }
      },
      // threshold 0 + isIntersecting, never a visible-area ratio: a photo waiting to be revealed is
      // clipped to nothing (clip-path), and current Chrome reports its visible ratio as 0 even when it
      // is on screen — a ratio threshold would never fire and the photo would stay hidden.
      { rootMargin: "0px 0px -6% 0px", threshold: 0 },
    );
    document.querySelectorAll("[data-reveal], [data-reveal-mask]").forEach((el) => io.observe(el));

    // ── Decorative scroll effects (GSAP, idle-loaded) ─────────
    let disposed = false;
    let revert: (() => void) | undefined;
    const hasEffects = document.querySelector("[data-parallax], [data-hero-frame]");
    const loadEffects = async () => {
      if (disposed || !hasEffects) return;
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
          const target = el.querySelector<HTMLElement>("[data-parallax-target]") ?? el.querySelector("img");
          if (!target) return;
          const amount = Number(el.dataset.parallax || 10);
          gsap.set(target, { scale: 1 + amount / 50 });
          gsap.fromTo(
            target,
            { yPercent: -amount },
            { yPercent: amount, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } },
          );
        });

        const frame = document.querySelector<HTMLElement>("[data-hero-frame]");
        if (frame) {
          const hero = frame.closest("section") ?? frame;
          const inset = window.innerWidth < 768 ? "0% 4% 0% 4%" : "0% 2.5% 0% 2.5%";
          gsap.fromTo(
            frame,
            { clipPath: `inset(${inset})` },
            { clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "60% top", scrub: 0.6 } },
          );
          const media = frame.querySelector<HTMLElement>("[data-hero-media]");
          if (media)
            gsap.to(media, { scale: 1.08, yPercent: 6, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
          const copy = document.querySelector<HTMLElement>("[data-hero-copy]");
          if (copy)
            gsap.to(copy, { yPercent: -18, opacity: 0, ease: "none", scrollTrigger: { trigger: hero, start: "35% top", end: "85% top", scrub: true } });
        }
      });
      revert = () => ctx.revert();
      window.setTimeout(() => !disposed && ScrollTrigger.refresh(), 400);
    };

    let idleId: number | undefined;
    let timer: number | undefined;
    const schedule = () => {
      const run = () => void loadEffects().catch(() => {});
      if (typeof window.requestIdleCallback === "function") idleId = window.requestIdleCallback(run, { timeout: 2000 });
      else timer = window.setTimeout(run, 1200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    return () => {
      disposed = true;
      io.disconnect();
      early.disconnect();
      window.clearTimeout(earlyTimer);
      window.removeEventListener("load", schedule);
      if (idleId && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      if (timer) window.clearTimeout(timer);
      revert?.();
    };
  }, [pathname]);

  return null;
}
