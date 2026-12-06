import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { asSystem } from "@/server/db";
import { applySync } from "@/server/channels/sync";
import { fetchCalendar, FeedError, type Channel } from "@/server/channels/safe-fetch";
import { deliverPending } from "@/server/services/notifications";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduled calendar sync. Call with header  Authorization: Bearer <CRON_SECRET>
 * (Vercel Cron sends this automatically when CRON_SECRET is set). Each feed is fetched outside
 * any database transaction and applied atomically; one failing feed never affects the others.
 */
function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const got = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const conns = await asSystem((tx) =>
    tx.query<{ id: string; propertyId: string; channel: Channel; url: string; label: string }>(
      `select id, property_id as "propertyId", channel, ical_url as url, label from public.channel_connections where ical_url is not null and status in ('active','error')`,
    ),
  );
  const results: { label: string; ok: boolean; detail: string }[] = [];
  for (const c of conns) {
    if (c.url.startsWith("fixture:") && process.env.NODE_ENV === "production") {
      results.push({ label: c.label, ok: false, detail: "Fixture URLs are ignored in production" });
      continue;
    }
    let outcome: Parameters<typeof applySync>[3];
    try {
      outcome = { ok: true, ...(await fetchCalendar(c.url, c.channel)) };
    } catch (e) {
      outcome = { ok: false, error: e instanceof FeedError ? e.message : "Could not fetch the calendar.", httpStatus: e instanceof FeedError ? e.httpStatus : undefined };
    }
    try {
      const r = await asSystem((tx) => applySync({ tx, actor: { kind: "system", label: "system:sync" }, propertyId: c.propertyId }, c.id, "scheduled", outcome));
      results.push({ label: c.label, ok: r.ok, detail: r.ok ? `active ${(r as { active: number }).active}` : (r as { message: string }).message });
    } catch (e) {
      results.push({ label: c.label, ok: false, detail: (e as Error).message.slice(0, 200) });
    }
  }
  // Also flush any queued owner emails.
  const props = [...new Set(conns.map((c) => c.propertyId))];
  for (const p of props) await asSystem((tx) => deliverPending(tx, p)).catch(() => undefined);
  return NextResponse.json({ synced: results.length, results }, { headers: { "Cache-Control": "no-store" } });
}
