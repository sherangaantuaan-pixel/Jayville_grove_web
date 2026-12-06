import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { currentSession, NAV } from "@/server/auth/admin";
import { logoutAction } from "@/actions/admin";
import { LogoMark } from "@/components/Logo";
import AdminNavLinks from "./NavLinks";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Villa management", template: "%s · Jay Ville Grove admin" }, robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  const sess = await currentSession();
  if (!sess) {
    return (
      <main id="main" className="flex min-h-dvh items-center justify-center bg-ivory px-4">
        <div className="max-w-md text-center">
          <h1 className="font-display text-3xl text-palm">No access yet</h1>
          <p className="mt-3 text-sm text-muted">
            You are signed in as {user.email}, but this account has not been given access to Jay Ville Grove. Ask the owner to invite you.
          </p>
          <form action={logoutAction} className="mt-6">
            <button className="min-h-11 rounded-sm border border-palm/35 px-4 text-sm text-palm">Sign out</button>
          </form>
        </div>
      </main>
    );
  }
  const items = NAV.filter((n) => n.roles.includes(sess.role));
  const groups = [...new Set(items.map((i) => i.group))];
  const roleLabel = { owner: "Owner", manager: "Manager", staff: "Staff" }[sess.role];

  return (
    <div className="min-h-dvh bg-[#f6f4ea] text-ink">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-palm/12 bg-ivory px-4 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2">
          <LogoMark className="w-8" />
          <span className="font-label text-xs tracking-[0.18em] text-palm uppercase">Jay Ville Grove</span>
        </Link>
        <details className="group relative">
          <summary className="flex h-11 cursor-pointer list-none items-center gap-2 rounded-sm border border-palm/25 px-3 text-sm text-palm [&::-webkit-details-marker]:hidden">
            Menu <span aria-hidden="true" className="transition-transform group-open:rotate-180">▾</span>
          </summary>
          <nav aria-label="Admin" className="absolute right-0 mt-2 max-h-[80dvh] w-72 overflow-y-auto rounded-sm border border-palm/15 bg-ivory p-2 shadow-xl">
            <AdminNavLinks items={items} groups={groups} />
            <form action={logoutAction} className="mt-2 border-t border-palm/12 pt-2">
              <button className="min-h-11 w-full rounded-sm px-3 text-left text-sm text-muted hover:bg-sand/60">Sign out</button>
            </form>
          </nav>
        </details>
      </header>

      <div className="lg:grid lg:grid-cols-[15.5rem_1fr]">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-palm/12 bg-ivory lg:flex">
          <Link href="/admin" className="flex items-center gap-3 px-5 py-5">
            <LogoMark className="w-10" />
            <span>
              <span className="block font-label text-[0.8rem] tracking-[0.18em] text-palm uppercase">Jay Ville Grove</span>
              <span className="block text-xs text-muted">Villa management</span>
            </span>
          </Link>
          <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-4">
            <AdminNavLinks items={items} groups={groups} />
          </nav>
          <div className="border-t border-palm/12 px-5 py-4 text-xs">
            <p className="truncate text-ink">{sess.name ?? sess.user.email}</p>
            <p className="text-muted">{roleLabel}</p>
            <div className="mt-3 flex items-center justify-between">
              <Link href="/" className="text-muted underline-offset-4 hover:text-palm hover:underline">View website</Link>
              <form action={logoutAction}>
                <button className="min-h-9 text-muted underline-offset-4 hover:text-palm hover:underline">Sign out</button>
              </form>
            </div>
          </div>
        </aside>
        <main id="main" className="min-w-0 px-4 py-6 md:px-8 md:py-8 xl:px-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
