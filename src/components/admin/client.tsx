"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/** Submit button that shows progress and optionally asks for confirmation first. */
export function SubmitButton({
  children,
  confirm,
  variant = "primary",
  className = "",
  name,
  value,
}: {
  children: ReactNode;
  confirm?: string;
  variant?: "primary" | "outline" | "danger" | "ghost";
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  const v =
    variant === "primary"
      ? "bg-palm text-ivory hover:bg-palm-950"
      : variant === "danger"
        ? "border border-[#9b2c1f]/50 text-[#7a2a1d] hover:bg-[#9b2c1f]/6"
        : variant === "ghost"
          ? "text-palm hover:bg-palm/6"
          : "border border-palm/35 text-palm hover:border-palm hover:bg-palm/5";
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 text-sm font-medium transition-colors disabled:cursor-wait disabled:opacity-60 ${v} ${className}`}
    >
      {pending ? "Working…" : children}
    </button>
  );
}

/** Copies text (e.g. a calendar export URL) to the clipboard. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  return (
    <button
      type="button"
      onClick={async (e) => {
        const btn = e.currentTarget;
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = "Copied";
        } catch {
          btn.textContent = "Copy failed — select and copy manually";
        }
      }}
      className="inline-flex min-h-11 items-center rounded-sm border border-palm/35 px-4 text-sm text-palm hover:border-palm"
    >
      {label}
    </button>
  );
}
