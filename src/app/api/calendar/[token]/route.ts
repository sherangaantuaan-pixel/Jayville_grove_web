import { NextResponse, type NextRequest } from "next/server";
import { asSystem } from "@/server/db";
import { exportCalendar } from "@/server/channels/sync";

export const dynamic = "force-dynamic";

/** Private iCal export for Airbnb / Booking.com: /api/calendar/<secret-token>.ics */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const clean = token.replace(/\.ics$/i, "");
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(clean)) return new NextResponse("Not found", { status: 404 });
  try {
    const ics = await asSystem((tx) => exportCalendar(tx, clean));
    if (!ics) return new NextResponse("Not found", { status: 404 });
    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="jay-ville-grove.ics"',
        "Cache-Control": "private, max-age=300",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch (e) {
    console.error("calendar export failed", (e as Error).message);
    return new NextResponse("Temporarily unavailable", { status: 503, headers: { "Retry-After": "300" } });
  }
}
