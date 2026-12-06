"use client";

import { useActionState, useState } from "react";
import { forgotPasswordAction, loginAction, type LoginState } from "@/actions/admin";

export default function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [state, action, pending] = useActionState<LoginState, FormData>(mode === "login" ? loginAction : forgotPasswordAction, {});
  return (
    <div>
      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={next} />
        <label className="block">
          <span className="mb-1 block text-sm text-ink/80">Email</span>
          <input name="email" type="email" autoComplete="username" required className="w-full min-h-12 rounded-sm border border-palm/25 bg-white px-3 text-base focus:border-palm focus:outline-none focus:ring-1 focus:ring-palm" />
        </label>
        {mode === "login" && (
          <label className="block">
            <span className="mb-1 block text-sm text-ink/80">Password</span>
            <input name="password" type="password" autoComplete="current-password" required className="w-full min-h-12 rounded-sm border border-palm/25 bg-white px-3 text-base focus:border-palm focus:outline-none focus:ring-1 focus:ring-palm" />
          </label>
        )}
        {state.error && <p role="alert" className="text-sm text-[#8a2518]">{state.error}</p>}
        {state.info && <p role="status" className="text-sm text-palm">{state.info}</p>}
        <button type="submit" disabled={pending} className="w-full min-h-12 rounded-sm bg-palm text-sm font-medium tracking-wide text-ivory hover:bg-palm-950 disabled:opacity-60">
          {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Send reset link"}
        </button>
      </form>
      <button type="button" onClick={() => setMode(mode === "login" ? "forgot" : "login")} className="mt-4 min-h-11 text-sm text-muted underline underline-offset-4 hover:text-palm">
        {mode === "login" ? "Forgot your password?" : "Back to sign in"}
      </button>
    </div>
  );
}
