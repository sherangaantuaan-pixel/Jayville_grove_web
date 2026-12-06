import type { Queryable } from "../db/types";
import { mergeRanges } from "@/lib/booking/dates";
import { BLOCKING_STATUSES } from "@/lib/booking/status";

/**
 * THE single source of truth for availability. The public booking page, the request
 * intake, owner approvals, manual bookings, date changes and blocks all call this.
 */
export type BusyRange = {
  id: string;
  kind: "reservation" | "block" | "external";
  start: string; // inclusive
  end: string; // exclusive
  label: string;
  source?: string;
  status?: string;
};

const BLOCKING_SQL = `(${BLOCKING_STATUSES.map((s) => `'${s}'`).join(",")})`;

export async function busyRanges(
  tx: Queryable,
  { unitId, from, to, excludeReservationId, excludeBlockId, turnaroundDays = 0 }: {
    unitId: string;
    from: string;
    to: string;
    excludeReservationId?: string | null;
    excludeBlockId?: string | null;
    turnaroundDays?: number;
  },
): Promise<BusyRange[]> {
  // Reservations are widened by the turnaround window on both sides so a stay cannot start
  // or end inside another stay's cleaning gap.
  const t = Math.max(0, Math.floor(turnaroundDays));
  const rows = await tx.query<BusyRange>(
    `select r.id, 'reservation' as kind, r.check_in as start, (r.check_out + $5::int) as "end",
            r.reference as label, r.source, r.status
       from public.reservations r
      where r.unit_id = $1 and r.status in ${BLOCKING_SQL}
        and r.check_in < ($3::date + $5::int) and (r.check_out + $5::int) > $2::date
        and ($4::uuid is null or r.id <> $4::uuid)
     union all
     select b.id, 'block', b.start_date, b.end_date, coalesce(b.reason, 'Blocked by owner'), 'owner', null
       from public.availability_blocks b
      where b.unit_id = $1 and b.start_date < $3::date and b.end_date > $2::date
        and ($6::uuid is null or b.id <> $6::uuid)
     union all
     select e.id, 'external', e.start_date, e.end_date, c.label, c.channel, null
       from public.imported_events e join public.channel_connections c on c.id = e.connection_id
      where e.unit_id = $1 and e.status = 'active' and c.status <> 'disabled'
        and e.start_date < $3::date and e.end_date > $2::date
      order by 3`,
    [unitId, from, to, excludeReservationId ?? null, t, excludeBlockId ?? null],
  );
  return rows;
}

export async function checkAvailability(
  tx: Queryable,
  input: { unitId: string; checkIn: string; checkOut: string; excludeReservationId?: string | null; excludeBlockId?: string | null; turnaroundDays?: number },
) {
  const conflicts = await busyRanges(tx, {
    unitId: input.unitId,
    from: input.checkIn,
    to: input.checkOut,
    excludeReservationId: input.excludeReservationId,
    excludeBlockId: input.excludeBlockId,
    turnaroundDays: input.turnaroundDays,
  });
  return { available: conflicts.length === 0, conflicts };
}

export function describeConflicts(conflicts: BusyRange[]): string {
  const parts = conflicts.map((c) => {
    const when = `${c.start} → ${c.end}`;
    if (c.kind === "reservation") return `reservation ${c.label} (${when})`;
    if (c.kind === "block") return `owner block "${c.label}" (${when})`;
    return `${c.label} calendar (${when})`;
  });
  return `These dates overlap: ${parts.join("; ")}.`;
}

export type ChannelHealth = {
  id: string;
  channel: "airbnb" | "booking_com" | "other";
  label: string;
  status: "not_connected" | "active" | "error" | "disabled";
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  eventCount: number;
  stale: boolean;
};

export async function channelHealth(tx: Queryable, propertyId: string, staleHours: number): Promise<ChannelHealth[]> {
  return tx.query<ChannelHealth>(
    `select id, channel, label, status, last_success_at as "lastSuccessAt", last_attempt_at as "lastAttemptAt",
            last_error as "lastError", event_count as "eventCount",
            (status = 'active' and (last_success_at is null or last_success_at < now() - make_interval(hours => $2))) as stale
       from public.channel_connections where property_id = $1 order by channel, label`,
    [propertyId, staleHours],
  );
}

/**
 * Public view: only merged unavailable date ranges — no sources, names or references —
 * plus an honest statement of whether external calendars are verified.
 */
export async function publicAvailability(tx: Queryable, { propertyId, unitId, from, to, staleHours, turnaroundDays }: {
  propertyId: string;
  unitId: string;
  from: string;
  to: string;
  staleHours: number;
  turnaroundDays: number;
}) {
  const busy = await busyRanges(tx, { unitId, from, to, turnaroundDays });
  const health = await channelHealth(tx, propertyId, staleHours);
  const otas = health.filter((h) => h.channel !== "other" && h.status !== "disabled");
  const verified = otas.length > 0 && otas.every((h) => h.status === "active" && !h.stale);
  return {
    unavailable: mergeRanges(busy),
    externalCalendars: {
      verified,
      connected: otas.filter((h) => h.status === "active").length,
      total: otas.length,
      stale: otas.some((h) => h.stale),
      lastSuccessAt: otas.map((h) => h.lastSuccessAt).filter(Boolean).sort().at(0) ?? null,
    },
  };
}
