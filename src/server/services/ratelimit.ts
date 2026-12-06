import crypto from "node:crypto";
import type { Queryable } from "../db/types";
import { AppError } from "./context";

/** Salted SHA-256 so raw IP addresses and emails are never stored. */
export function hashKey(value: string): string {
  const salt = process.env.RATE_LIMIT_SALT ?? "jvg-dev-salt";
  return crypto.createHash("sha256").update(`${salt}:${value}`).digest("hex").slice(0, 40);
}

/**
 * Fixed-window counter stored in Postgres (works across serverless instances).
 * Throws AppError("rate_limited") when the limit is exceeded.
 */
export async function enforceRateLimit(tx: Queryable, key: string, limit: number, windowSeconds: number) {
  const rows = await tx.query<{ hits: number }>(
    `insert into public.rate_limits (key, window_start, hits)
     values ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), 1)
     on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1
     returning hits`,
    [key, windowSeconds],
  );
  if ((rows[0]?.hits ?? 0) > limit) {
    throw new AppError("rate_limited", "Too many requests from this connection. Please wait a little and try again, or contact us directly.");
  }
  // Opportunistic cleanup of old windows
  if (Math.random() < 0.05) await tx.query(`delete from public.rate_limits where window_start < now() - interval '2 days'`);
}
