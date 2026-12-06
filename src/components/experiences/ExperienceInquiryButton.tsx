"use client";

import Link from "next/link";
import { inquiryStore } from "@/lib/inquiry-store";
import type { ActivityId } from "@/data/experiences";
import { ArrowRight } from "@/components/ui";

/**
 * Adds the experience to the saved inquiry and opens the inquiry form with it preselected.
 * The `?add=` parameter also preselects it for visitors arriving from a shared link.
 */
export default function ExperienceInquiryButton({
  activity,
  label = "Inquire",
  variant = "primary",
  srContext,
}: {
  activity: ActivityId;
  label?: string;
  variant?: "primary" | "outline" | "ivory";
  srContext?: string;
}) {
  return (
    <Link
      href={`/inquiries?add=${activity}#inquiry-form`}
      onClick={() => inquiryStore.addActivity(activity)}
      className={`btn ${variant === "primary" ? "btn-primary" : variant === "ivory" ? "btn-ivory" : "btn-outline"}`}
    >
      {label}
      {srContext && <span className="sr-only"> about {srContext}</span>}
      <ArrowRight />
    </Link>
  );
}
