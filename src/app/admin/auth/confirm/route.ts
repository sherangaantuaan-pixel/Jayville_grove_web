import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { authProvider, supabaseServer } from "@/server/auth/session";

/**
 * Supabase email links (team invitations, password resets) land here.
 * Configure the Supabase email templates to link to:
 *   {{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/admin/set-password
 *   {{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/admin/set-password
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = url.searchParams.get("next") ?? "/admin";
  const safeNext = next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
  if (authProvider() !== "supabase" || !tokenHash || !type) {
    return NextResponse.redirect(new URL("/admin/login?error=That%20link%20is%20invalid%20or%20has%20expired.", url));
  }
  const { error } = await (await supabaseServer()).auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return NextResponse.redirect(new URL("/admin/login?error=That%20link%20is%20invalid%20or%20has%20expired.", url));
  return NextResponse.redirect(new URL(safeNext, url));
}
