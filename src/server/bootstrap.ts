import crypto from "node:crypto";
import type { Database, Queryable } from "./db/types";
import { site } from "@/config/site";
import { DEFAULT_TEMPLATES } from "./services/notifications";
import { PROPERTY_SLUG } from "./services/property";

/**
 * Idempotent property setup from the site's confirmed facts. Never overwrites values the
 * owner has since edited. Pricing, times and capacity stay EMPTY until the owner sets them.
 */
export async function ensurePropertySetup(tx: Queryable) {
  const existing = await tx.query<{ id: string }>(`select id from public.properties where slug = $1`, [PROPERTY_SLUG]);
  const propertyId =
    existing[0]?.id ??
    (
      await tx.query<{ id: string }>(`insert into public.properties (slug, name, timezone, currency) values ($1, $2, 'Asia/Colombo', 'LKR') returning id`, [
        PROPERTY_SLUG,
        site.name,
      ])
    )[0].id;
  await tx.query(
    `insert into public.units (property_id, name, is_default, bedrooms, bathrooms, max_guests)
     values ($1, 'Entire villa', true, $2, $3, $4) on conflict (property_id, name) do nothing`,
    [propertyId, site.stay.bedrooms, site.stay.bathrooms, site.stay.maxGuests],
  );
  await tx.query(
    `insert into public.property_settings (property_id, max_guests, notification_email, whatsapp_number, check_in_time, check_out_time)
     values ($1, $2, $3, $4, $5, $6) on conflict (property_id) do nothing`,
    [
      propertyId,
      site.stay.maxGuests,
      site.contact.email,
      site.contact.whatsapp[0]?.number ?? null,
      site.stay.checkInTime,
      site.stay.checkOutTime,
    ],
  );
  const unit = (await tx.query<{ id: string }>(`select id from public.units where property_id = $1 and is_default`, [propertyId]))[0];
  for (const c of [
    { channel: "airbnb", label: "Airbnb" },
    { channel: "booking_com", label: "Booking.com" },
  ]) {
    await tx.query(
      `insert into public.channel_connections (property_id, unit_id, channel, label) values ($1, $2, $3, $4) on conflict (property_id, channel, label) do nothing`,
      [propertyId, unit.id, c.channel, c.label],
    );
  }
  for (const t of DEFAULT_TEMPLATES) {
    await tx.query(`insert into public.message_templates (property_id, key, name, subject, body) values ($1,$2,$3,$4,$5) on conflict (property_id, key) do nothing`, [
      propertyId, t.key, t.name, t.subject, t.body,
    ]);
  }
  return propertyId;
}

/** scrypt password hash for the local development login only. */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 32);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, s, k] = stored.split("$");
  if (alg !== "scrypt" || !s || !k) return false;
  const key = crypto.scryptSync(password, Buffer.from(s, "base64"), 32);
  const expected = Buffer.from(k, "base64");
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

export const DEV_USERS = [
  { email: "owner@jayvillegrove.test", name: "Villa Owner (dev)", role: "owner" },
  { email: "manager@jayvillegrove.test", name: "Villa Manager (dev)", role: "manager" },
  { email: "staff@jayvillegrove.test", name: "Housekeeping Staff (dev)", role: "staff" },
] as const;

export const devPassword = () => process.env.DEV_LOGIN_PASSWORD ?? "jayville-dev-only";

/** DEVELOPMENT ONLY: property + three test logins (owner/manager/staff). Refuses to run in production. */
export async function bootstrapDevelopment(db: Database) {
  if (process.env.NODE_ENV === "production") throw new Error("Development bootstrap must never run in production.");
  await db.transaction(async (tx) => {
    const propertyId = await ensurePropertySetup(tx);
    for (const u of DEV_USERS) {
      const id =
        (await tx.query<{ id: string }>(`select id from auth.users where email = $1`, [u.email]))[0]?.id ??
        (await tx.query<{ id: string }>(`insert into auth.users (email) values ($1) returning id`, [u.email]))[0].id;
      await tx.query(`insert into public.profiles (id, email, full_name) values ($1,$2,$3) on conflict (id) do nothing`, [id, u.email, u.name]);
      await tx.query(`insert into public.memberships (property_id, user_id, role) values ($1,$2,$3) on conflict (property_id, user_id) do nothing`, [propertyId, id, u.role]);
      await tx.query(`insert into dev_auth.credentials (user_id, password_hash) values ($1,$2) on conflict (user_id) do nothing`, [id, hashPassword(devPassword())]);
    }
  });
}
