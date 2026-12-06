"use client";

import { useEffect, useRef, useState } from "react";

type Props = { src1080: string; src720: string; label: string };

/**
 * Muted, looping background film layered over the (server-rendered) poster photograph.
 * It only loads when motion is allowed and the visitor is not on Save-Data, and
 * fades in once playable — the photograph remains the fallback in every other case.
 */
export default function HeroVideo({ src1080, src720, label }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const sentinel = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (reduce || conn?.saveData || !sentinel.current) return;
    const wide = window.matchMedia("(min-width: 1024px) and (min-resolution: 1.5dppx), (min-width: 1440px)").matches;
    // The poster photograph is the LCP element. The film only starts downloading once the
    // page has fully loaded, the main thread is idle and the frame is near the viewport.
    let cancelled = false;
    let loaded = document.readyState === "complete";
    let near = false;
    let idleId: number | undefined;
    let timer: number | undefined;
    const go = () => !cancelled && setSrc(wide ? src1080 : src720);
    const maybeStart = () => {
      if (!loaded || !near || timer) return;
      timer = window.setTimeout(() => {
        if ("requestIdleCallback" in window) idleId = window.requestIdleCallback(go, { timeout: 2500 });
        else go();
      }, 600);
    };
    const onLoad = () => {
      loaded = true;
      maybeStart();
    };
    if (!loaded) window.addEventListener("load", onLoad, { once: true });
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          near = true;
          io.disconnect();
          maybeStart();
        }
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(sentinel.current);
    return () => {
      cancelled = true;
      io.disconnect();
      window.removeEventListener("load", onLoad);
      if (timer) window.clearTimeout(timer);
      if (idleId && "cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
    };
  }, [src1080, src720]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !src) return;
    v.muted = true;
    const play = v.play();
    if (play) play.catch(() => setPaused(true));
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) v.pause();
      else if (!paused) v.play().catch(() => undefined);
    });
    io.observe(v);
    return () => io.disconnect();
  }, [src, paused]);

  if (!src) return <span ref={sentinel} aria-hidden="true" className="pointer-events-none absolute inset-0" />;

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => undefined);
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  return (
    <>
      <video
        ref={ref}
        src={src}
        muted
        loop
        playsInline
        autoPlay
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        onCanPlay={() => setReady(true)}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1600ms] ${ready ? "opacity-100" : "opacity-0"}`}
      />
      <button
        type="button"
        onClick={toggle}
        className="on-dark absolute right-4 bottom-4 z-20 flex h-11 items-center gap-2 bg-palm-950/55 px-4 font-label text-[0.68rem] tracking-[0.2em] text-ivory uppercase backdrop-blur-sm transition-colors hover:bg-palm-950/75 md:right-8 md:bottom-8"
        aria-label={paused ? `Play ${label}` : `Pause ${label}`}
      >
        <span aria-hidden="true" className="flex h-3 w-3 items-center justify-center">
          {paused ? (
            <svg viewBox="0 0 10 12" className="h-3 w-2.5 fill-current">
              <path d="M0 0l10 6-10 6z" />
            </svg>
          ) : (
            <svg viewBox="0 0 10 12" className="h-3 w-2.5 fill-current">
              <path d="M0 0h3v12H0zM7 0h3v12H7z" />
            </svg>
          )}
        </span>
        {paused ? "Play" : "Pause"}
      </button>
    </>
  );
}
