import type { Queryable } from "../db/types";
import type { PricingSettings, RateRule, DiscountRule } from "@/lib/booking/pricing";
import { AppError, audit, requireRole, type Ctx } from "./context";

export const PROPERTY_SLUG = "jay-ville-grove";

export type Property = { id: string; slug: string; name: string; timezone: string; currency: string; unitId: string };

export async function getProperty(tx: Queryable, slug = PROPERTY_SLUG): Promise<Property> {
  const rows = await tx.query<Property>(
    `select p.id, p.slug, p.name, p.timezone, p.currency, u.id as "unitId"
       from public.properties p join public.units u on u.property_id = p.id and u.is_default
      where p.slug = $1`,
    [slug],
  );
  if (!rows[0]) throw new AppError("not_found", "Property is not set up yet.");
  return rows[0];
}

export type Settings = {
  checkInTime: string | null;
  checkOutTime: string | null;
  minNights: number;
  maxNights: number;
  maxGuests: number | null;
  turnaroundDays: number;
  bookingWindowDays: number;
  bookingEnabled: boolean;
  baseRateMinor: number | null;
  weekendRateMinor: number | null;
  weekendNights: number[];
  cleaningFeeMinor: number | null;
  extraGuestThreshold: number | null;
  extraGuestFeeMinor: number | null;
  serviceChargeBp: number;
  taxBp: number;
  depositBp: number | null;
  whatsappNumber: string | null;
  notificationEmail: string | null;
  syncStaleHours: number;
  houseRules: string | null;
};

export async function getSettings(tx: Queryable, propertyId: string): Promise<Settings> {
  const rows = await tx.query<Settings>(
    `select to_char(check_in_time, 'HH24:MI') as "checkInTime", to_char(check_out_time, 'HH24:MI') as "checkOutTime",
            min_nights as "minNights", max_nights as "maxNights", max_guests as "maxGuests", turnaround_days as "turnaroundDays",
            booking_window_days as "bookingWindowDays", booking_enabled as "bookingEnabled",
            base_rate_minor as "baseRateMinor", weekend_rate_minor as "weekendRateMinor", weekend_nights as "weekendNights",
            cleaning_fee_minor as "cleaningFeeMinor", extra_guest_threshold as "extraGuestThreshold", extra_guest_fee_minor as "extraGuestFeeMinor",
            service_charge_bp as "serviceChargeBp", tax_bp as "taxBp", deposit_bp as "depositBp",
            whatsapp_number as "whatsappNumber", notification_email as "notificationEmail", sync_stale_hours as "syncStaleHours",
            house_rules as "houseRules"
       from public.property_settings where property_id = $1`,
    [propertyId],
  );
  if (!rows[0]) throw new AppError("not_found", "Property settings are missing.");
  return rows[0];
}

export async function getPricingInputs(tx: Queryable, property: Property) {
  const s = await getSettings(tx, property.id);
  const settings: PricingSettings = {
    currency: property.currency,
    baseRateMinor: s.baseRateMinor,
    weekendRateMinor: s.weekendRateMinor,
    weekendNights: s.weekendNights,
    cleaningFeeMinor: s.cleaningFeeMinor,
    extraGuestThreshold: s.extraGuestThreshold,
    extraGuestFeeMinor: s.extraGuestFeeMinor,
    serviceChargeBp: s.serviceChargeBp,
    taxBp: s.taxBp,
    minNights: s.minNights,
  };
  const ruleRows = await tx.query<{
    id: string;
    name: string;
    kind: "rate" | "length_discount";
    startDate: string | null;
    endDate: string | null;
    nightlyRateMinor: number | null;
    weekendRateMinor: number | null;
    minNights: number | null;
    discountBp: number | null;
    priority: number;
  }>(
    `select id, name, kind, start_date as "startDate", end_date as "endDate", nightly_rate_minor as "nightlyRateMinor",
            weekend_rate_minor as "weekendRateMinor", min_nights as "minNights", discount_bp as "discountBp", priority
       from public.pricing_rules where property_id = $1 and active order by priority desc, start_date`,
    [property.id],
  );
  const rules: (RateRule | DiscountRule)[] = ruleRows.map((r) =>
    r.kind === "rate"
      ? {
          id: r.id,
          name: r.name,
          kind: "rate",
          startDate: r.startDate!,
          endDate: r.endDate!,
          nightlyRateMinor: r.nightlyRateMinor!,
          weekendRateMinor: r.weekendRateMinor,
          minNights: r.minNights,
          priority: r.priority,
        }
      : { id: r.id, name: r.name, kind: "length_discount", minNights: r.minNights!, discountBp: r.discountBp! },
  );
  return { settings, rules, raw: s };
}

const SETTING_COLUMNS: Record<keyof Settings, string> = {
  checkInTime: "check_in_time",
  checkOutTime: "check_out_time",
  minNights: "min_nights",
  maxNights: "max_nights",
  maxGuests: "max_guests",
  turnaroundDays: "turnaround_days",
  bookingWindowDays: "booking_window_days",
  bookingEnabled: "booking_enabled",
  baseRateMinor: "base_rate_minor",
  weekendRateMinor: "weekend_rate_minor",
  weekendNights: "weekend_nights",
  cleaningFeeMinor: "cleaning_fee_minor",
  extraGuestThreshold: "extra_guest_threshold",
  extraGuestFeeMinor: "extra_guest_fee_minor",
  serviceChargeBp: "service_charge_bp",
  taxBp: "tax_bp",
  depositBp: "deposit_bp",
  whatsappNumber: "whatsapp_number",
  notificationEmail: "notification_email",
  syncStaleHours: "sync_stale_hours",
  houseRules: "house_rules",
};

export async function updateSettings(ctx: Ctx, patch: Partial<Settings>) {
  await requireRole(ctx, ["owner"]);
  const keys = (Object.keys(patch) as (keyof Settings)[]).filter((k) => k in SETTING_COLUMNS);
  if (!keys.length) return;
  const sets = keys.map((k, i) => `${SETTING_COLUMNS[k]} = $${i + 2}`).join(", ");
  await ctx.tx.query(`update public.property_settings set ${sets}, updated_at = now() where property_id = $1`, [
    ctx.propertyId,
    ...keys.map((k) => patch[k]),
  ]);
  await audit(ctx, "settings.update", "property_settings", ctx.propertyId, { fields: keys });
}
