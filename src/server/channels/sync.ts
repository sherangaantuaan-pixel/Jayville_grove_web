import crypto from "node:crypto";
import type { Queryable } from "../db/types";
import { addDays, todayIn } from "@/lib/booking/dates";
import { actorId, AppError, audit, requireRole, type Ctx } from "../services/context";
import { buildIcs, parseIcs } from "./ical";
import { validateFeedUrl, fixturesAllowed, FeedError, type Channel } from "./safe-fetch";

/**
 * Calendar synchronisation engine (iCal). Designed behind a small adapter contract so an
 * approved OTA API / channel manager can replace iCal later without touching bookings.
 */
export interface CalendarSource {
  fetch(url: string, channel: Channel): Promise<{ text: string; httpStatus: number }>;
}

export type Connection = {
  id: string;
  channel: Channel;
  label: string;
  icalUrl: string | null;
  status: "not_connected" | "active" | "error" | "disabled";
  unitId: string;
  propertyId: string;
  emptyStreak: number;
};

export async function getConnection(tx: Queryable, id: string, propertyId: string): Promise<Connection> {
  const rows = await tx.query<Connection>(
    `select id, channel, label, ical_url as "icalUrl", status, unit_id as "unitId", property_id as "propertyId", empty_streak as "emptyStreak"
       from public.channel_connections where id = $1 and property_id = $2`,
    [id, propertyId],
  );
  if (!rows[0]) throw new AppError("not_found", "Calendar connection not found.");
  return rows[0];
}

export function maskUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("fixture:")) return url;
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}/…${url.slice(-6)}`;
  } catch {
    return "…";
  }
}

/** Owner saves (or replaces) a private calendar URL. Validated, never shown in full again. */
export async function setConnectionUrl(ctx: Ctx, id: string, rawUrl: string, ownHosts: string[]) {
  await requireRole(ctx, ["owner"]);
  const conn = await getConnection(ctx.tx, id, ctx.propertyId);
  const url = rawUrl.trim();
  if (url.startsWith("fixture:")) {
    if (!fixturesAllowed()) throw new AppError("invalid", "Test fixtures cannot be used in production.");
  } else {
    try {
      validateFeedUrl(url, conn.channel, ownHosts);
    } catch (e) {
      throw new AppError("invalid", (e as FeedError).message);
    }
  }
  await ctx.tx.query(
    `update public.channel_connections set ical_url = $3, status = 'active', last_error = null, empty_streak = 0, updated_at = now() where id = $1 and property_id = $2`,
    [id, ctx.propertyId, url],
  );
  await audit(ctx, "channel.connect", "channel_connection", id, { channel: conn.channel });
}

/** Disconnect: stop syncing and release the dates this feed was blocking (explicit owner action). */
export async function disconnectChannel(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner"]);
  const conn = await getConnection(ctx.tx, id, ctx.propertyId);
  await ctx.tx.query(
    `update public.channel_connections set ical_url = null, status = 'not_connected', last_error = null, event_count = 0, empty_streak = 0, updated_at = now() where id = $1`,
    [id],
  );
  await ctx.tx.query(`update public.imported_events set status = 'cancelled', updated_at = now() where connection_id = $1 and status = 'active'`, [id]);
  await audit(ctx, "channel.disconnect", "channel_connection", id, { channel: conn.channel });
}

export type SyncOutcome = { ok: true; text: string; httpStatus: number } | { ok: false; error: string; httpStatus?: number };

/**
 * Applies a fetched feed idempotently.
 *  • New events → inserted; changed events → updated; CANCELLED or removed events → marked cancelled
 *  • A failed fetch NEVER removes existing blocks (status becomes "error", old data kept)
 *  • An empty feed is only trusted after two consecutive empty results
 */
export async function applySync(ctx: Ctx, connectionId: string, trigger: "manual" | "scheduled" | "validation", outcome: SyncOutcome, now = new Date()) {
  await requireRole(ctx, ["owner"]);
  const conn = await getConnection(ctx.tx, connectionId, ctx.propertyId);
  const tz = (await ctx.tx.query<{ timezone: string }>(`select timezone from public.properties where id = $1`, [ctx.propertyId]))[0].timezone;
  const run = (
    await ctx.tx.query<{ id: string }>(`insert into public.sync_runs (connection_id, property_id, trigger) values ($1,$2,$3) returning id`, [connectionId, ctx.propertyId, trigger])
  )[0].id;

  const fail = async (message: string, httpStatus?: number) => {
    await ctx.tx.query(`update public.sync_runs set status = 'failed', finished_at = now(), http_status = $2, message = $3 where id = $1`, [run, httpStatus ?? null, message.slice(0, 900)]);
    if (trigger !== "validation") {
      await ctx.tx.query(`update public.channel_connections set status = 'error', last_attempt_at = now(), last_error = $2, updated_at = now() where id = $1`, [connectionId, message.slice(0, 900)]);
    }
    return { ok: false as const, message, runId: run };
  };

  if (!outcome.ok) return fail(outcome.error, outcome.httpStatus);
  let events;
  try {
    events = parseIcs(outcome.text, tz);
  } catch (e) {
    return fail((e as Error).message, outcome.httpStatus);
  }

  const today = todayIn(tz, now);
  const windowStart = addDays(today, -60);
  const windowEnd = addDays(today, 3 * 366);
  const inWindow = events.filter((e) => e.end > windowStart && e.start < windowEnd);

  if (trigger === "validation") {
    await ctx.tx.query(`update public.sync_runs set status = 'success', finished_at = now(), http_status = $2, events_seen = $3, message = 'Validation only — nothing imported' where id = $1`, [
      run, outcome.httpStatus, inWindow.length,
    ]);
    const sorted = inWindow.filter((e) => !e.cancelled).sort((a, b) => (a.start < b.start ? -1 : 1));
    return { ok: true as const, runId: run, events: sorted.length, first: sorted[0]?.start ?? null, last: sorted.at(-1)?.end ?? null };
  }

  const existing = await ctx.tx.query<{ id: string; uid: string; hash: string; status: string; end: string }>(
    `select id, external_uid as uid, content_hash as hash, status, end_date as "end" from public.imported_events where connection_id = $1`,
    [connectionId],
  );
  const byUid = new Map(existing.map((e) => [e.uid, e]));
  let created = 0;
  let updated = 0;
  let cancelled = 0;
  const seen = new Set<string>();
  for (const e of inWindow) {
    seen.add(e.uid);
    const prev = byUid.get(e.uid);
    const status = e.cancelled ? "cancelled" : "active";
    if (!prev) {
      if (e.cancelled) continue;
      await ctx.tx.query(
        `insert into public.imported_events (connection_id, property_id, unit_id, external_uid, start_date, end_date, summary, status, content_hash)
         values ($1,$2,$3,$4,$5,$6,$7,'active',$8)`,
        [connectionId, ctx.propertyId, conn.unitId, e.uid, e.start, e.end, e.summary, e.hash],
      );
      created++;
    } else if (prev.hash !== e.hash || prev.status !== status) {
      await ctx.tx.query(
        `update public.imported_events set start_date = $2, end_date = $3, summary = $4, status = $5, content_hash = $6, last_seen_at = now(), updated_at = now() where id = $1`,
        [prev.id, e.start, e.end, e.summary, status, e.hash],
      );
      if (status === "cancelled") cancelled++;
      else updated++;
    } else {
      await ctx.tx.query(`update public.imported_events set last_seen_at = now() where id = $1`, [prev.id]);
    }
  }

  const activeMissing = existing.filter((e) => e.status === "active" && !seen.has(e.uid) && e.end > windowStart);
  let message: string | null = null;
  let emptyStreak = 0;
  let runStatus: "success" | "warning" = "success";
  if (inWindow.length === 0 && activeMissing.length > 0 && conn.emptyStreak < 1) {
    // Possible glitch on the platform side: keep existing blocks until confirmed by the next sync.
    emptyStreak = conn.emptyStreak + 1;
    runStatus = "warning";
    message = `The feed returned no events. ${activeMissing.length} existing block(s) were kept and will be released only if the next sync is also empty.`;
  } else {
    for (const m of activeMissing) {
      await ctx.tx.query(`update public.imported_events set status = 'cancelled', updated_at = now() where id = $1`, [m.id]);
      cancelled++;
    }
  }
  const activeCount = (
    await ctx.tx.query<{ n: number }>(`select count(*)::int as n from public.imported_events where connection_id = $1 and status = 'active'`, [connectionId])
  )[0].n;
  await ctx.tx.query(
    `update public.sync_runs set status = $2, finished_at = now(), http_status = $3, events_seen = $4, created_count = $5, updated_count = $6, cancelled_count = $7, message = $8 where id = $1`,
    [run, runStatus, outcome.httpStatus, inWindow.length, created, updated, cancelled, message],
  );
  await ctx.tx.query(
    `update public.channel_connections set status = 'active', last_attempt_at = now(), last_success_at = now(), last_error = $2, event_count = $3, empty_streak = $4, updated_at = now() where id = $1`,
    [connectionId, message, activeCount, emptyStreak],
  );
  if (trigger === "manual") await audit(ctx, "channel.sync", "channel_connection", connectionId, { created, updated, cancelled });
  return { ok: true as const, runId: run, created, updated, cancelled, active: activeCount, warning: message };
}

// ── Export feeds ─────────────────────────────────────────────────────────────
export const tokenHash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

export async function createExportFeed(ctx: Ctx, label: string) {
  await requireRole(ctx, ["owner"]);
  const unit = (await ctx.tx.query<{ id: string }>(`select id from public.units where property_id = $1 and is_default`, [ctx.propertyId]))[0];
  const token = crypto.randomBytes(32).toString("base64url");
  const rows = await ctx.tx.query<{ id: string }>(
    `insert into public.export_feeds (property_id, unit_id, label, token_hash, token_hint, created_by) values ($1,$2,$3,$4,$5,$6) returning id`,
    [ctx.propertyId, unit.id, label.trim() || "Calendar export", tokenHash(token), token.slice(-4), actorId(ctx)],
  );
  await audit(ctx, "export_feed.create", "export_feed", rows[0].id);
  return { id: rows[0].id, token };
}

export async function revokeExportFeed(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner"]);
  const rows = await ctx.tx.query<{ id: string }>(`update public.export_feeds set revoked_at = now() where id = $1 and property_id = $2 and revoked_at is null returning id`, [id, ctx.propertyId]);
  if (!rows[0]) throw new AppError("not_found", "Feed not found or already revoked.");
  await audit(ctx, "export_feed.revoke", "export_feed", id);
}

/**
 * Public export (by secret token). Contains ONLY direct-website / manual reservations and owner
 * blocks — never guest names or contact details, and never events imported from an OTA or
 * reservations sourced from an OTA (prevents loops and duplicate propagation).
 */
export async function exportCalendar(tx: Queryable, token: string, now = new Date()): Promise<string | null> {
  if (!token || token.length > 128) return null;
  const feed = (
    await tx.query<{ id: string; unitId: string; propertyId: string; name: string; tz: string }>(
      `update public.export_feeds f set last_fetched_at = now() from public.properties p
        where f.token_hash = $1 and f.revoked_at is null and p.id = f.property_id
        returning f.id, f.unit_id as "unitId", f.property_id as "propertyId", p.name, p.timezone as tz`,
      [tokenHash(token)],
    )
  )[0];
  if (!feed) return null;
  const from = addDays(todayIn(feed.tz, now), -30);
  const rows = await tx.query<{ uid: string; start: string; end: string; summary: string }>(
    `select 'res-' || r.id || '@jayvillegrove' as uid, r.check_in as start, r.check_out as "end", 'Not available' as summary
       from public.reservations r
      where r.unit_id = $1 and r.status in ('awaiting_payment','confirmed','checked_in','checked_out')
        and r.source in ('direct','manual','other') and r.check_out > $2::date
     union all
     select 'block-' || b.id || '@jayvillegrove', b.start_date, b.end_date, 'Not available'
       from public.availability_blocks b where b.unit_id = $1 and b.end_date > $2::date
     order by 2`,
    [feed.unitId, from],
  );
  return buildIcs({ name: `${feed.name} — availability`, events: rows, now });
}
