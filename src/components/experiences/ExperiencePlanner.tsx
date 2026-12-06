"use client";

import Link from "next/link";
import { availableActivities } from "@/data/experiences";
import { inquiryStore, useInquiry } from "@/lib/inquiry-store";
import { ArrowRight } from "@/components/ui";

/** Scene 7 — choose any number of experiences; the choice travels to the inquiry form. */
export default function ExperiencePlanner() {
  const { activities } = useInquiry();
  const count = activities.length;

  return (
    <div>
      <fieldset>
        <legend className="sr-only">Choose the experiences that interest you</legend>
        <ul className="grid gap-3 sm:grid-cols-2">
          {availableActivities.map((a) => {
            const checked = activities.includes(a.id);
            return (
              <li key={a.id}>
                <label
                  className={`group flex min-h-16 cursor-pointer items-center gap-4 border px-5 py-4 transition-colors duration-300 ${
                    checked ? "border-gold-soft bg-ivory/10" : "border-ivory/25 hover:border-ivory/60"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={checked}
                    onChange={() => inquiryStore.toggleActivity(a.id)}
                  />
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-soft ${
                      checked ? "border-gold-soft bg-gold-soft text-palm-950" : "border-ivory/60"
                    }`}
                  >
                    {checked && (
                      <svg viewBox="0 0 12 10" className="h-2.5 w-3" fill="none">
                        <path d="M1 5l3.5 3.5L11 1" stroke="currentColor" strokeWidth="1.8" />
                      </svg>
                    )}
                  </span>
                  <span className="text-ivory">{a.label}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div className="mt-10 flex flex-col items-start gap-6">
        <p className="text-sm text-ivory/80" aria-live="polite">
          {count === 0
            ? "No experiences selected — you can also simply inquire about your stay."
            : `${count} experience${count === 1 ? "" : "s"} selected. Your choices will be carried into the inquiry form.`}
        </p>
        <div className="flex flex-wrap gap-3">
          {count > 0 && (
            <button type="button" onClick={() => inquiryStore.setActivities([])} className="btn btn-ghost-light">
              Clear
            </button>
          )}
          <Link href="/inquiries#inquiry-form" className="btn btn-ivory">
            Plan Your Experiences <ArrowRight />
          </Link>
        </div>
      </div>
    </div>
  );
}
