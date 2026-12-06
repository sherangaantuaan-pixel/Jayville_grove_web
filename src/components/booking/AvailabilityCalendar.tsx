"use client";

import { useMemo, useRef, useState } from "react";
import { addDays, addMonths, daysInMonth, isoWeekday, monthStart } from "@/lib/booking/dates";

type Range = { start: string; end: string };

/**
 * Date-range picker over real availability. A night is unavailable if it falls inside any
 * unavailable range [start, end). Check-out may land on the first night of a later booking.
 * Keyboard: arrow keys move, Enter/Space selects (roving tabindex).
 */
export default function AvailabilityCalendar({
  today,
  lastBookable,
  unavailable,
  checkIn,
  checkOut,
  onChange,
}: {
  today: string;
  lastBookable: string;
  unavailable: Range[];
  checkIn: string | null;
  checkOut: string | null;
  onChange: (checkIn: string | null, checkOut: string | null) => void;
}) {
  const [viewStart, setViewStart] = useState(monthStart(checkIn ?? today));
  const [focusDate, setFocusDate] = useState(checkIn ?? today);
  const gridRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<string | null>(null);

  const isBlockedNight = useMemo(() => {
    const sorted = [...unavailable].sort((a, b) => (a.start < b.start ? -1 : 1));
    return (d: string) => sorted.some((r) => d >= r.start && d < r.end);
  }, [unavailable]);

  /** Latest allowed checkout for a given check-in: up to the first unavailable night. */
  const maxCheckout = (start: string) => {
    let d = start;
    for (let i = 0; i < 400; i++) {
      const next = addDays(d, 1);
      if (isBlockedNight(next) || next > addDays(lastBookable, 60)) return next;
      d = next;
    }
    return d;
  };

  const selecting = checkIn && !checkOut;
  const limit = selecting ? maxCheckout(checkIn) : null;

  const state = (d: string) => {
    const past = d < today;
    const beyond = d > lastBookable && !selecting;
    if (selecting) {
      if (d <= checkIn!) return d === checkIn ? "start" : past || isBlockedNight(d) ? "disabled" : "available";
      return d <= limit! ? "available" : "disabled";
    }
    if (past || beyond || isBlockedNight(d)) return "disabled";
    return "available";
  };

  const inRange = (d: string) => {
    const end = checkOut ?? (selecting && hover && hover > checkIn! && hover <= limit! ? hover : null);
    return checkIn && end ? d >= checkIn && d < end : false;
  };

  const pick = (d: string) => {
    const s = state(d);
    if (s === "disabled") return;
    if (!checkIn || checkOut) return onChange(d, null);
    if (d <= checkIn) return onChange(d, null);
    onChange(checkIn, d);
  };

  const move = (delta: number) => {
    const next = addDays(focusDate, delta);
    if (next < monthStart(today)) return;
    setFocusDate(next);
    if (next < viewStart) setViewStart(monthStart(next));
    if (next >= addMonths(viewStart, 2)) setViewStart(addMonths(monthStart(next), -1));
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus());
  };

  const onKey = (e: React.KeyboardEvent) => {
    const map: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (map[e.key] !== undefined) {
      e.preventDefault();
      move(map[e.key]);
    }
  };

  const months = [viewStart, addMonths(viewStart, 1)];
  const canPrev = viewStart > monthStart(today);
  const canNext = viewStart < monthStart(lastBookable);
  const label = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

  return (
    <div>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setViewStart(addMonths(viewStart, -1))}
          disabled={!canPrev}
          className="flex h-11 w-11 items-center justify-center border border-palm/25 text-palm disabled:opacity-30"
          aria-label="Previous month"
        >
          <svg viewBox="0 0 12 20" className="h-4 w-2.5" fill="none" aria-hidden="true"><path d="M11 1L2 10l9 9" stroke="currentColor" strokeWidth="1.4" /></svg>
        </button>
        <p className="font-label text-xs tracking-[0.2em] text-muted uppercase" aria-live="polite">
          {selecting ? "Now choose your check-out date" : checkIn && checkOut ? "Dates selected" : "Choose your check-in date"}
        </p>
        <button
          type="button"
          onClick={() => setViewStart(addMonths(viewStart, 1))}
          disabled={!canNext}
          className="flex h-11 w-11 items-center justify-center border border-palm/25 text-palm disabled:opacity-30"
          aria-label="Next month"
        >
          <svg viewBox="0 0 12 20" className="h-4 w-2.5" fill="none" aria-hidden="true"><path d="M1 1l9 9-9 9" stroke="currentColor" strokeWidth="1.4" /></svg>
        </button>
      </div>

      <div ref={gridRef} className="mt-5 grid gap-8 md:grid-cols-2" onKeyDown={onKey} onMouseLeave={() => setHover(null)}>
        {months.map((m, mi) => {
          const offset = isoWeekday(m) - 1;
          const n = daysInMonth(m);
          return (
            <div key={m} className={mi === 1 ? "hidden md:block" : ""}>
              <h3 className="text-center font-display text-2xl text-palm">
                {new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}T00:00:00Z`))}
              </h3>
              <div className="mt-4 grid grid-cols-7 text-center font-label text-[0.68rem] tracking-[0.12em] text-muted uppercase" aria-hidden="true">
                {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                  <span key={d} className="py-2">{d}</span>
                ))}
              </div>
              <div role="grid" aria-label="Choose dates" className="grid grid-cols-7 gap-y-1">
                {Array.from({ length: offset }, (_, i) => (
                  <span key={`e${i}`} />
                ))}
                {Array.from({ length: n }, (_, i) => {
                  const d = addDays(m, i);
                  const s = state(d);
                  const isStart = d === checkIn;
                  const isEnd = d === checkOut;
                  const range = inRange(d);
                  const blocked = s === "disabled" && d >= today && isBlockedNight(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      data-date={d}
                      tabIndex={d === focusDate ? 0 : -1}
                      onClick={() => pick(d)}
                      onMouseEnter={() => setHover(d)}
                      onFocus={() => setFocusDate(d)}
                      aria-disabled={s === "disabled"}
                      aria-pressed={isStart || isEnd}
                      aria-label={`${label(d)}${blocked ? ", unavailable" : s === "disabled" ? ", not selectable" : ""}${isStart ? ", check-in" : ""}${isEnd ? ", check-out" : ""}`}
                      className={`relative flex h-11 items-center justify-center text-[0.95rem] transition-colors sm:h-12 ${
                        isStart || isEnd
                          ? "bg-palm font-medium text-ivory"
                          : range
                            ? "bg-palm/12 text-palm"
                            : s === "disabled"
                              ? `cursor-not-allowed text-ink/30 ${blocked ? "line-through decoration-gold/70" : ""}`
                              : "text-ink hover:bg-sand"
                      }`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
        <span className="flex items-center gap-2"><span aria-hidden="true" className="h-3 w-3 bg-palm" /> Selected</span>
        <span className="flex items-center gap-2"><span aria-hidden="true" className="text-ink/30 line-through decoration-gold/70">14</span> Unavailable</span>
        {(checkIn || checkOut) && (
          <button type="button" onClick={() => onChange(null, null)} className="ml-auto min-h-11 underline underline-offset-4 hover:text-palm">
            Clear dates
          </button>
        )}
      </div>
    </div>
  );
}
