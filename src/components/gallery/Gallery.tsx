"use client";

import Img from "@/components/Img";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Photo, PhotoCategory } from "@/data/photos";

type Filter = { id: string; label: string; key: "all" | PhotoCategory[] };

export default function Gallery({ photos, filters }: { photos: Photo[]; filters: Filter[] }) {
  const [filter, setFilter] = useState("all");
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const lastTrigger = useRef<HTMLElement | null>(null);
  const touchX = useRef<number | null>(null);

  const active = filters.find((f) => f.id === filter) ?? filters[0];
  const visible = active.key === "all" ? photos : photos.filter((p) => (active.key as PhotoCategory[]).includes(p.category));

  const open = (i: number, el: HTMLElement) => {
    lastTrigger.current = el;
    setIndex(i);
  };
  const close = useCallback(() => setIndex(null), []);
  const step = useCallback(
    (dir: 1 | -1) => setIndex((i) => (i === null ? i : (i + dir + visible.length) % visible.length)),
    [visible.length],
  );

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (index !== null && !d.open) {
      d.showModal();
      document.body.style.overflow = "hidden";
    }
    if (index === null && d.open) d.close();
  }, [index]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClose = () => {
      document.body.style.overflow = "";
      setIndex(null);
      lastTrigger.current?.focus();
    };
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, step]);

  const current = index !== null ? visible[index] : null;

  return (
    <>
      <div role="group" aria-label="Filter photographs" className="flex flex-wrap gap-2">
        {filters.map((f) => {
          const n = f.key === "all" ? photos.length : photos.filter((p) => (f.key as PhotoCategory[]).includes(p.category)).length;
          const selected = f.id === filter;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter(f.id)}
              className={`min-h-11 border px-4 font-label sm:px-5 text-xs tracking-[0.18em] uppercase transition-colors duration-300 ${
                selected ? "border-palm bg-palm text-ivory" : "border-palm/25 text-palm hover:border-palm"
              }`}
            >
              {f.label} <span className={selected ? "text-gold-soft" : "text-gold-ink"}>{n}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        Showing {visible.length} photographs
      </p>

      <ul className="mt-8 grid grid-cols-2 gap-2 sm:mt-10 sm:gap-4 lg:block lg:columns-3 lg:[&>li]:mb-4">
        {visible.map((p, i) => (
          <li key={p.slug} className="lg:break-inside-avoid">
            <button
              type="button"
              onClick={(e) => open(i, e.currentTarget)}
              className="group relative block w-full overflow-hidden bg-sand"
              aria-label={`Open photograph: ${p.alt}`}
            >
              <Img
                src={p.src}
                alt=""
                width={p.width}
                height={p.height}
                sizes="(min-width: 1024px) 31vw, (min-width: 768px) calc(50vw - 3rem), (min-width: 640px) calc(50vw - 1.75rem), calc(50vw - 1.5rem)"
                priority={i < 4}
                placeholder="blur"
                blurDataURL={p.blurDataURL}
                className="aspect-[4/5] h-auto w-full object-cover transition-transform duration-[1200ms] lg:aspect-auto ease-[var(--ease-grove)] group-hover:scale-[1.03]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-palm-950/0 transition-colors duration-500 group-hover:bg-palm-950/10"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        aria-label="Photograph viewer"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-palm-950 p-0 text-ivory backdrop:bg-palm-950/90"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        {current && (
          <div className="on-dark flex h-full flex-col">
            <div className="flex items-center justify-between px-4 py-3 md:px-8 md:py-5">
              <p className="font-label text-xs tracking-[0.2em] text-ivory/80 uppercase" aria-live="polite">
                {(index ?? 0) + 1} / {visible.length}
              </p>
              <button
                type="button"
                onClick={close}
                className="flex h-11 items-center gap-3 px-2 font-label text-xs tracking-[0.2em] text-ivory uppercase"
                autoFocus
              >
                Close
                <svg viewBox="0 0 14 14" aria-hidden="true" className="h-3.5 w-3.5" fill="none">
                  <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.3" />
                </svg>
              </button>
            </div>
            <div className="relative min-h-0 flex-1">
              <Img
                key={current.slug}
                src={current.src}
                alt={current.alt}
                fill
                sizes="100vw"
                className="object-contain"
              />
              <button
                type="button"
                onClick={() => step(-1)}
                className="absolute top-1/2 left-2 flex h-12 w-12 -translate-y-1/2 items-center justify-center bg-palm-950/50 text-ivory backdrop-blur-sm md:left-6"
                aria-label="Previous photograph"
              >
                <svg viewBox="0 0 12 20" aria-hidden="true" className="h-4 w-2.5" fill="none">
                  <path d="M11 1L2 10l9 9" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                className="absolute top-1/2 right-2 flex h-12 w-12 -translate-y-1/2 items-center justify-center bg-palm-950/50 text-ivory backdrop-blur-sm md:right-6"
                aria-label="Next photograph"
              >
                <svg viewBox="0 0 12 20" aria-hidden="true" className="h-4 w-2.5" fill="none">
                  <path d="M1 1l9 9-9 9" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              </button>
            </div>
            <p className="mx-auto max-w-3xl px-6 py-4 text-center text-sm leading-relaxed text-ivory/85 md:py-6">{current.alt}</p>
          </div>
        )}
      </dialog>
    </>
  );
}
