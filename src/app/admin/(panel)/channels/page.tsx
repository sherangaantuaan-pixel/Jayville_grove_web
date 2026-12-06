import { cookies, headers } from "next/headers";
import { load } from "@/server/auth/admin";
import { channelHealth } from "@/server/services/availability";
import { getSettings } from "@/server/services/property";
import { maskUrl } from "@/server/channels/sync";
import { fixturesAllowed } from "@/server/channels/safe-fetch";
import { channelUrlAction, createFeedAction, disconnectAction, revokeFeedAction, syncNowAction, testConnectionAction } from "@/actions/admin";
import { Badge, Card, Field, inputCls, Notice, PageHeader } from "@/components/admin/ui";
import { CopyButton, SubmitButton } from "@/components/admin/client";

export const metadata = { title: "Channel integrations" };

const fmt = (ts: string | null) => (ts ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(new Date(ts.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00"))) : "Never");

export default async function Channels({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const { data } = await load(["owner"], async (ctx) => {
    const s = await getSettings(ctx.tx, ctx.propertyId);
    return {
      staleHours: s.syncStaleHours,
      health: await channelHealth(ctx.tx, ctx.propertyId, s.syncStaleHours),
      urls: await ctx.tx.query<{ id: string; url: string | null }>(`select id, ical_url as url from public.channel_connections where property_id = $1`, [ctx.propertyId]),
      runs: await ctx.tx.query<{ connectionId: string; startedAt: string; status: string; message: string | null; created: number; updated: number; cancelled: number; trigger: string }>(
        `select connection_id as "connectionId", started_at as "startedAt", status, message, created_count as created, updated_count as updated, cancelled_count as cancelled, trigger
           from public.sync_runs where property_id = $1 order by started_at desc limit 30`,
        [ctx.propertyId],
      ),
      feeds: await ctx.tx.query<{ id: string; label: string; hint: string; createdAt: string; revokedAt: string | null; lastFetchedAt: string | null }>(
        `select id, label, token_hint as hint, created_at as "createdAt", revoked_at as "revokedAt", last_fetched_at as "lastFetchedAt" from public.export_feeds where property_id = $1 order by created_at desc`,
        [ctx.propertyId],
      ),
    };
  });
  const jar = await cookies();
  const newToken = jar.get("jvg_new_feed")?.value ?? null;
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const help: Record<string, string> = {
    airbnb: "Airbnb: Listing → Availability → Connect calendars (or “Sync calendars”) → Export calendar → copy the link (ends in .ics).",
    booking_com: "Booking.com Extranet: Rates & Availability → Sync calendars → Export calendar → copy the link.",
  };

  return (
    <>
      <PageHeader title="Channel integrations" description="Import blocked dates from Airbnb and Booking.com (iCal), and give them your direct bookings in return." />
      <Notice notice={sp.notice} error={sp.error} />

      <div className="mb-4 rounded-sm border-l-4 border-gold bg-white/70 px-4 py-3 text-sm text-muted">
        <strong className="text-ink">Important:</strong> iCal calendars are not real-time. Platforms are checked when you press “Sync now” and on the scheduled sync;
        a booking made on Airbnb a few minutes ago may not appear yet. Approvals always warn you when a calendar is not connected or is out of date
        (older than {data.staleHours} hours). This is not an Airbnb or Booking.com API connection.
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {data.health.map((c) => {
          const url = data.urls.find((u) => u.id === c.id)?.url ?? null;
          const runs = data.runs.filter((r) => r.connectionId === c.id).slice(0, 5);
          const state = c.status === "not_connected" ? "Awaiting calendar URL" : c.status === "error" ? "Sync error" : c.stale ? "Out of date" : "Connected";
          return (
            <Card key={c.id} title={c.label} actions={<Badge tone={c.status === "active" && c.stale ? "error" : c.status}>{state}</Badge>}>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div><dt className="text-xs text-muted">Last successful sync</dt><dd>{fmt(c.lastSuccessAt)}</dd></div>
                <div><dt className="text-xs text-muted">Last attempt</dt><dd>{fmt(c.lastAttemptAt)}</dd></div>
                <div><dt className="text-xs text-muted">Active imported blocks</dt><dd>{c.eventCount}</dd></div>
                <div><dt className="text-xs text-muted">Calendar link</dt><dd className="truncate">{maskUrl(url) ?? "Not set"}</dd></div>
              </dl>
              {c.lastError && <p className="mt-2 rounded-sm bg-[#9b2c1f]/6 px-3 py-2 text-sm text-[#7a2a1d]">{c.lastError}</p>}
              <form action={channelUrlAction} className="mt-4 space-y-2">
                <input type="hidden" name="id" value={c.id} />
                <Field label={url ? "Replace calendar link" : "Paste the calendar export link"} name={`url-${c.id}`} hint={help[c.channel]}>
                  <input id={`url-${c.id}`} name="url" type="text" inputMode="url" autoComplete="off" spellCheck={false} required className={inputCls} placeholder="https://…" />
                </Field>
                <SubmitButton variant={url ? "outline" : "primary"}>{url ? "Replace link" : "Save link"}</SubmitButton>
              </form>
              {url && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-palm/10 pt-3">
                  <form action={syncNowAction}><input type="hidden" name="id" value={c.id} /><SubmitButton>Sync now</SubmitButton></form>
                  <form action={testConnectionAction}><input type="hidden" name="id" value={c.id} /><SubmitButton variant="outline">Test link</SubmitButton></form>
                  <form action={disconnectAction}><input type="hidden" name="id" value={c.id} /><SubmitButton variant="danger" confirm={`Disconnect ${c.label}? Its imported blocked dates will be released.`}>Disconnect</SubmitButton></form>
                </div>
              )}
              {runs.length > 0 && (
                <details className="mt-3 text-sm">
                  <summary className="min-h-10 cursor-pointer py-2 text-muted">Sync history</summary>
                  <ul className="space-y-1 text-xs">
                    {runs.map((r) => (
                      <li key={r.startedAt} className="flex flex-wrap justify-between gap-2 border-b border-palm/8 py-1">
                        <span>{fmt(r.startedAt)} · {r.trigger}</span>
                        <span className={r.status === "failed" ? "text-[#9b2c1f]" : "text-muted"}>{r.status}{r.status !== "failed" ? ` · +${r.created} ~${r.updated} −${r.cancelled}` : ""}{r.message ? ` · ${r.message}` : ""}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Card>
          );
        })}
      </div>

      <Card title="Export your direct bookings to Airbnb & Booking.com" className="mt-4">
        <p className="text-sm text-muted">
          This private feed contains only dates held by direct-website and manual reservations plus your owner blocks — never guest names or contact details,
          and never dates imported from Airbnb or Booking.com (so no loops). Import it on each platform (“Import calendar”).
        </p>
        {newToken && (
          <div className="mt-3 rounded-sm border border-palm/30 bg-palm/5 p-3">
            <p className="text-sm font-medium text-palm">Copy this link now — it will not be shown again:</p>
            <p className="mt-2 break-all rounded-sm bg-white px-2 py-2 font-mono text-xs">{`${origin}/api/calendar/${newToken}.ics`}</p>
            <div className="mt-2"><CopyButton text={`${origin}/api/calendar/${newToken}.ics`} label="Copy link" /></div>
          </div>
        )}
        <form action={createFeedAction} className="mt-4 flex flex-wrap items-end gap-2">
          <Field label="Label" name="label"><input id="label" name="label" defaultValue="Airbnb & Booking.com import" className={`${inputCls} w-72`} /></Field>
          <SubmitButton>Create export link</SubmitButton>
        </form>
        {data.feeds.length > 0 && (
          <ul className="mt-4 divide-y divide-palm/8 text-sm">
            {data.feeds.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{f.label} <span className="text-xs text-muted">· …{f.hint} · created {fmt(f.createdAt)} · last fetched {fmt(f.lastFetchedAt)}</span></span>
                {f.revokedAt ? <Badge>Revoked</Badge> : (
                  <form action={revokeFeedAction}><input type="hidden" name="id" value={f.id} /><SubmitButton variant="danger" confirm="Revoke this link? Platforms using it will stop receiving your direct bookings.">Revoke</SubmitButton></form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Recommended set-up (avoids double bookings and loops)" className="mt-4">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Here: paste the <strong className="text-ink">Airbnb</strong> export link and the <strong className="text-ink">Booking.com</strong> export link, then “Sync now”.</li>
          <li>On Airbnb and on Booking.com: import <strong className="text-ink">this website’s export link</strong> (create it above).</li>
          <li>Also link Airbnb and Booking.com <strong className="text-ink">directly to each other</strong> (each imports the other’s export link), because this website does not forward one platform’s bookings to the other.</li>
          <li>Keep minimum notice / preparation time on each platform, since calendar updates can take time to arrive.</li>
        </ol>
        {fixturesAllowed() && (
          <p className="mt-3 rounded-sm border border-dashed border-gold/60 bg-sand/40 px-3 py-2 text-xs text-muted">
            Development only: test with <code>fixture:airbnb-sample</code>, <code>fixture:airbnb-updated</code>, <code>fixture:booking-sample</code>, <code>fixture:empty</code> or <code>fixture:malformed</code>.
            Fixtures are refused in production builds.
          </p>
        )}
      </Card>
    </>
  );
}
