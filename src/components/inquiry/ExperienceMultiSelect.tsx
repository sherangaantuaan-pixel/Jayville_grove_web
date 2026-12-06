"use client";

import { useEffect, useId, useRef, useState } from "react";
import { availableActivities, activityLabel, type ActivityId } from "@/data/experiences";

/**
 * Accessible multi-select: a disclosure button that reveals a group of native checkboxes.
 * Supports none / one / many / all. Selected items appear as removable chips.
 * The panel expands inline (no floating overlay) so chips stay reachable and touch use is comfortable.
 */
export default function ExperienceMultiSelect({
  value,
  onChange,
}: {
  value: ActivityId[];
  onChange: (next: ActivityId[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const labelId = `${id}-label`;
  const panelId = `${id}-panel`;
  const allIds = availableActivities.map((a) => a.id);
  const allSelected = allIds.every((a) => value.includes(a));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapper.current && !wrapper.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (a: ActivityId) => onChange(value.includes(a) ? value.filter((v) => v !== a) : [...value, a]);
  // Keep the canonical order regardless of click order.
  const ordered = allIds.filter((a) => value.includes(a));
  const summary =
    value.length === 0 ? "Select experiences (optional)" : allSelected ? "All experiences selected" : `${value.length} selected`;

  return (
    <div ref={wrapper} className="relative">
      <p id={labelId} className="field-label">
        Which experiences interest you?
      </p>
      <button
        ref={trigger}
        type="button"
        className="field flex items-center justify-between gap-4 text-left"
        aria-expanded={open}
        aria-controls={panelId}
        aria-describedby={`${id}-hint`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={value.length ? "text-ink" : "text-muted"}>{summary}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 8"
          className={`h-2 w-3 shrink-0 text-palm transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          fill="none"
        >
          <path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </button>
      <p id={`${id}-hint`} className="field-hint">
        Choose none, one or several. All experiences are optional and confirmed separately.
      </p>

      <div
        id={panelId}
        role="group"
        aria-labelledby={labelId}
        hidden={!open}
        className="mt-3 border border-palm/30 bg-ivory-50 p-2 shadow-[0_24px_60px_-28px_rgba(23,38,31,0.35)]"
      >
        <ul>
          {availableActivities.map((a) => {
            const checked = value.includes(a.id);
            return (
              <li key={a.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-4 px-3 py-2.5 transition-colors hover:bg-sand/50">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(a.id)}
                    className="h-5 w-5 shrink-0 cursor-pointer accent-palm"
                  />
                  <span className="text-ink">{a.label}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-palm/15 px-1 pt-3 pb-1">
          <div className="flex gap-1">
            <button
              type="button"
              className="min-h-11 px-3 font-label text-xs tracking-[0.16em] text-palm uppercase hover:underline disabled:opacity-40"
              onClick={() => onChange(allIds)}
              disabled={allSelected}
            >
              Select all
            </button>
            <button
              type="button"
              className="min-h-11 px-3 font-label text-xs tracking-[0.16em] text-palm uppercase hover:underline disabled:opacity-40"
              onClick={() => onChange([])}
              disabled={value.length === 0}
            >
              Clear all
            </button>
          </div>
          <button
            type="button"
            className="btn btn-primary min-h-11! px-5! py-2!"
            onClick={() => {
              setOpen(false);
              trigger.current?.focus();
            }}
          >
            Done
          </button>
        </div>
      </div>

      {ordered.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Selected experiences">
          {ordered.map((a) => (
            <li key={a}>
              <span className="inline-flex items-center gap-1 border border-palm/30 bg-palm py-1 pr-1 pl-3.5 text-sm text-ivory">
                {activityLabel(a)}
                <button
                  type="button"
                  onClick={() => toggle(a)}
                  className="on-dark ml-1 flex h-8 w-8 items-center justify-center text-ivory/80 transition-colors hover:text-ivory"
                  aria-label={`Remove ${activityLabel(a)}`}
                >
                  <svg viewBox="0 0 10 10" aria-hidden="true" className="h-2.5 w-2.5" fill="none">
                    <path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
