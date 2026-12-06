"use client";

import { useActionState } from "react";
import { setPasswordAction, type LoginState } from "@/actions/admin";

export default function SetPasswordPage() {
  const [state, action, pending] = useActionState<LoginState, FormData>(setPasswordAction, {});
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-ivory px-4 py-12">
      <form action={action} className="w-full max-w-sm space-y-4">
        <h1 className="font-display text-4xl text-palm">Choose a password</h1>
        <p className="text-sm text-muted">At least 10 characters. You will use it with your email address to sign in.</p>
        {["password", "confirm"].map((n) => (
          <label key={n} className="block">
            <span className="mb-1 block text-sm text-ink/80">{n === "password" ? "New password" : "Repeat password"}</span>
            <input name={n} type="password" autoComplete="new-password" minLength={10} required className="w-full min-h-12 rounded-sm border border-palm/25 bg-white px-3 focus:border-palm focus:outline-none focus:ring-1 focus:ring-palm" />
          </label>
        ))}
        {state.error && <p role="alert" className="text-sm text-[#8a2518]">{state.error}</p>}
        <button type="submit" disabled={pending} className="w-full min-h-12 rounded-sm bg-palm text-sm font-medium text-ivory hover:bg-palm-950 disabled:opacity-60">
          {pending ? "Saving…" : "Save password"}
        </button>
      </form>
    </main>
  );
}
