import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { BOOKING_SYSTEM_ON } from "@/config/features";

/**
 * Runs before booking-system and /admin requests:
 *  • while the booking system is switched off (src/config/features.ts), /book goes to the inquiry
 *    form and the dashboard and calendar endpoints answer "not found"
 *  • refreshes the Supabase session cookie (production auth)
 *  • sends signed-out visitors to /admin/login (pages and actions re-check authorisation on the server)
 *  • marks every admin response as not indexable
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (!BOOKING_SYSTEM_ON) {
    if (path === "/book" || path.startsWith("/book/")) {
      const url = request.nextUrl.clone();
      url.pathname = "/inquiries";
      url.search = "";
      url.hash = "inquiry-form";
      return NextResponse.redirect(url, 307);
    }
    return new NextResponse("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" } });
  }
  if (!path.startsWith("/admin")) return NextResponse.next();

  const isPublicAdmin = path === "/admin/login" || path.startsWith("/admin/auth/");
  let response = NextResponse.next({ request });
  let signedIn = false;

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const c of list) request.cookies.set(c.name, c.value);
          response = NextResponse.next({ request });
          for (const c of list) response.cookies.set(c.name, c.value, c.options);
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    signedIn = Boolean(data.user);
  } else if (process.env.NODE_ENV !== "production") {
    signedIn = Boolean(request.cookies.get("jvg_dev_session")?.value);
  }

  if (!signedIn && !isPublicAdmin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = path === "/admin" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    const redirect = NextResponse.redirect(url);
    redirect.headers.set("X-Robots-Tag", "noindex, nofollow");
    return redirect;
  }
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/book", "/book/:path*", "/api/calendar/:path*", "/api/cron/:path*"],
};
