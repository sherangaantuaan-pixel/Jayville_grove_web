import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";
import { DEV_USERS } from "@/server/bootstrap";
import { authProvider, getSessionUser } from "@/server/auth/session";
import { LogoMark } from "@/components/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next = "/admin", error } = await searchParams;
  if (await getSessionUser()) redirect("/admin");
  const provider = authProvider();
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3">
          <LogoMark className="w-12" priority />
          <div>
            <p className="font-label text-sm tracking-[0.2em] text-palm uppercase">Jay Ville Grove</p>
            <p className="text-xs text-muted">Villa management</p>
          </div>
        </div>
        <h1 className="mt-10 font-display text-4xl text-palm">Sign in</h1>
        <p className="mt-2 text-sm text-muted">For the owner and invited team members only.</p>
        {error && <p role="alert" className="mt-4 text-sm text-[#8a2518]">{error}</p>}
        {provider === "none" ? (
          <p className="mt-8 rounded-sm border border-gold/60 bg-sand/40 p-4 text-sm text-ink">
            Sign-in is not configured. Add the Supabase environment variables described in the README.
          </p>
        ) : (
          <div className="mt-8">
            <LoginForm next={next} />
            {/* Rendered on the server only, and only when local development sign-in is active. */}
            {provider === "dev" && <DevLogins accounts={DEV_USERS.map((u) => ({ email: u.email, role: u.role }))} />}
          </div>
        )}
      </div>
    </main>
  );
}

function DevLogins({ accounts }: { accounts: { email: string; role: string }[] }) {
  if (accounts.length === 0) return null;
  return (
    <div className="mt-8 rounded-sm border border-dashed border-gold/60 bg-sand/40 p-4 text-xs text-muted">
      <p className="font-medium text-ink">Development mode — local test logins</p>
      <ul className="mt-2 space-y-1">
        {accounts.map((a) => (
          <li key={a.email}>
            <code>{a.email}</code> · {a.role}
          </li>
        ))}
      </ul>
      <p className="mt-2">Password: the value of DEV_LOGIN_PASSWORD (default “jayville-dev-only”). These accounts never exist in production.</p>
    </div>
  );
}
