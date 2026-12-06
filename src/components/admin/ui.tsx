import Link from "next/link";
import type { ReactNode } from "react";
import { STATUS_LABEL, SOURCE_LABEL, type BookingSource, type ReservationStatus } from "@/lib/booking/status";

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between">
      <div>
        {back && (
          <Link href={back.href} className="mb-2 inline-flex min-h-9 items-center gap-2 text-sm text-muted hover:text-palm">
            <span aria-hidden="true">←</span> {back.label}
          </Link>
        )}
        <h1 className="font-display text-3xl font-medium text-palm md:text-4xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ title, children, actions, className = "" }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-sm border border-palm/12 bg-white/70 p-4 shadow-[0_1px_0_rgba(25,59,47,0.04)] md:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="font-label text-[0.72rem] tracking-[0.18em] text-gold-ink uppercase">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone = "default", href }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "warn" | "good"; href?: string }) {
  const inner = (
    <>
      <p className="font-label text-[0.68rem] tracking-[0.16em] text-muted uppercase">{label}</p>
      <p className={`mt-1 font-display text-3xl leading-tight ${tone === "warn" ? "text-[#9b2c1f]" : "text-palm"}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </>
  );
  const cls = "block rounded-sm border border-palm/12 bg-white/70 p-4 transition-colors";
  return href ? (
    <Link href={href} className={`${cls} hover:border-palm/40`}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-[#f4e3b5] text-[#6b4e00]",
  awaiting_payment: "bg-[#e9dcc0] text-[#5b4300]",
  confirmed: "bg-palm text-ivory",
  checked_in: "bg-[#2c6e55] text-white",
  checked_out: "bg-sand text-ink",
  cancelled: "bg-[#eadad6] text-[#7a2a1d]",
  rejected: "bg-[#eadad6] text-[#7a2a1d]",
  open: "bg-[#f4e3b5] text-[#6b4e00]",
  in_progress: "bg-[#dbe7f3] text-[#1f4466]",
  done: "bg-palm text-ivory",
  draft: "bg-sand text-ink",
  sent: "bg-palm text-ivory",
  failed: "bg-[#eadad6] text-[#7a2a1d]",
  skipped: "bg-sand text-ink",
  not_connected: "bg-sand text-ink",
  active: "bg-palm text-ivory",
  error: "bg-[#eadad6] text-[#7a2a1d]",
};

export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  return <span className={`inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_STYLE[tone ?? ""] ?? "bg-sand text-ink"}`}>{children}</span>;
}

export const StatusBadge = ({ status }: { status: ReservationStatus }) => <Badge tone={status}>{STATUS_LABEL[status]}</Badge>;
export const SourceTag = ({ source }: { source: BookingSource }) => <span className="text-xs text-muted">{SOURCE_LABEL[source]}</span>;

export function Notice({ notice, error }: { notice?: string; error?: string }) {
  if (!notice && !error) return null;
  return (
    <div
      role={error ? "alert" : "status"}
      className={`mb-5 border-l-2 px-4 py-3 text-sm ${error ? "border-[#9b2c1f] bg-[#9b2c1f]/6 text-[#7a2a1d]" : "border-palm bg-palm/6 text-palm"}`}
    >
      {error ?? notice}
    </div>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-sm border border-dashed border-palm/25 px-4 py-8 text-center text-sm text-muted">
      <p>{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: ReactNode }) {
  return (
    <div className="-mx-4 overflow-x-auto md:mx-0">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-palm/15 text-left">
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-label text-[0.66rem] font-normal tracking-[0.16em] whitespace-nowrap text-muted uppercase first:pl-4 md:first:pl-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-palm/8">{children}</tbody>
      </table>
      {empty}
    </div>
  );
}

export const Td = ({ children, className = "" }: { children?: ReactNode; className?: string }) => <td className={`px-3 py-2.5 align-top first:pl-4 md:first:pl-3 ${className}`}>{children}</td>;

/** Compact form controls for the dashboard */
export function Field({ label, name, children, hint }: { label: string; name?: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block" htmlFor={name}>
      <span className="mb-1 block text-xs font-medium text-ink/80">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full min-h-11 rounded-sm border border-palm/25 bg-white px-3 py-2 text-[0.95rem] text-ink focus:border-palm focus:outline-none focus:ring-1 focus:ring-palm";

export function Btn({ children, variant = "primary", className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "danger" | "ghost" }) {
  const v =
    variant === "primary"
      ? "bg-palm text-ivory hover:bg-palm-950"
      : variant === "danger"
        ? "border border-[#9b2c1f]/50 text-[#7a2a1d] hover:bg-[#9b2c1f]/6"
        : variant === "ghost"
          ? "text-palm hover:bg-palm/6"
          : "border border-palm/35 text-palm hover:border-palm hover:bg-palm/5";
  return (
    <button {...rest} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 text-sm font-medium transition-colors disabled:opacity-50 ${v} ${className}`}>
      {children}
    </button>
  );
}

export function LinkBtn({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "outline" }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 text-sm font-medium transition-colors ${
        variant === "primary" ? "bg-palm text-ivory hover:bg-palm-950" : "border border-palm/35 text-palm hover:border-palm hover:bg-palm/5"
      }`}
    >
      {children}
    </Link>
  );
}
