import { applyBp, type Minor } from "./money";
import { eachNight, isoWeekday, rangesOverlap } from "./dates";

/**
 * Deterministic pricing engine. Pure function: same inputs → same quote.
 * Returns "quotation_required" whenever pricing is not fully configured — it never invents a price.
 */
export type PricingSettings = {
  currency: string;
  baseRateMinor: Minor | null;
  weekendRateMinor: Minor | null;
  weekendNights: number[]; // ISO weekday of the night (1=Mon … 7=Sun)
  cleaningFeeMinor: Minor | null;
  extraGuestThreshold: number | null;
  extraGuestFeeMinor: Minor | null; // per extra guest, per night
  serviceChargeBp: number;
  taxBp: number;
  minNights: number;
};

export type RateRule = {
  id: string;
  name: string;
  kind: "rate";
  startDate: string;
  endDate: string; // exclusive
  nightlyRateMinor: Minor;
  weekendRateMinor: Minor | null;
  minNights: number | null;
  priority: number;
};

export type DiscountRule = { id: string; name: string; kind: "length_discount"; minNights: number; discountBp: number };

export type QuoteInput = {
  checkIn: string;
  checkOut: string;
  guests: number;
  settings: PricingSettings;
  rules: (RateRule | DiscountRule)[];
};

export type QuoteLine = { label: string; amountMinor: Minor; kind: "accommodation" | "discount" | "fee" | "tax" };
export type NightPrice = { date: string; rateMinor: Minor; source: string };

export type Quote =
  | {
      status: "priced";
      currency: string;
      nights: number;
      nightly: NightPrice[];
      lines: QuoteLine[];
      totalMinor: Minor;
      minNights: number;
    }
  | { status: "quotation_required"; reason: string; nights: number; minNights: number }
  | { status: "invalid"; reason: string; nights: number; minNights: number };

export function effectiveMinNights(checkIn: string, checkOut: string, settings: PricingSettings, rules: QuoteInput["rules"]): number {
  let min = settings.minNights;
  for (const r of rules) {
    if (r.kind === "rate" && r.minNights && rangesOverlap(checkIn, checkOut, r.startDate, r.endDate)) min = Math.max(min, r.minNights);
  }
  return min;
}

export function computeQuote({ checkIn, checkOut, guests, settings, rules }: QuoteInput): Quote {
  const nights = eachNight(checkIn, checkOut);
  const minNights = effectiveMinNights(checkIn, checkOut, settings, rules);
  if (nights.length < 1) return { status: "invalid", reason: "Check-out must be after check-in.", nights: 0, minNights };
  if (nights.length < minNights)
    return { status: "invalid", reason: `A minimum stay of ${minNights} night${minNights === 1 ? "" : "s"} applies to these dates.`, nights: nights.length, minNights };

  const rateRules = rules
    .filter((r): r is RateRule => r.kind === "rate")
    .sort((a, b) => b.priority - a.priority || (a.startDate < b.startDate ? 1 : -1));

  const nightly: NightPrice[] = [];
  for (const date of nights) {
    const weekend = settings.weekendNights.includes(isoWeekday(date));
    const rule = rateRules.find((r) => date >= r.startDate && date < r.endDate);
    let rate: Minor | null;
    let source: string;
    if (rule) {
      rate = weekend && rule.weekendRateMinor ? rule.weekendRateMinor : rule.nightlyRateMinor;
      source = rule.name;
    } else {
      rate = weekend && settings.weekendRateMinor ? settings.weekendRateMinor : settings.baseRateMinor;
      source = weekend && settings.weekendRateMinor ? "Weekend rate" : "Standard rate";
    }
    if (rate == null) {
      return { status: "quotation_required", reason: "Rates for these dates are confirmed personally by our team.", nights: nights.length, minNights };
    }
    nightly.push({ date, rateMinor: rate, source });
  }

  const lines: QuoteLine[] = [];
  const accommodation = nightly.reduce((s, n) => s + n.rateMinor, 0);
  lines.push({ label: `${nights.length} night${nights.length === 1 ? "" : "s"}`, amountMinor: accommodation, kind: "accommodation" });

  const discount = rules
    .filter((r): r is DiscountRule => r.kind === "length_discount" && nights.length >= r.minNights)
    .sort((a, b) => b.discountBp - a.discountBp)[0];
  let subtotal = accommodation;
  if (discount) {
    const d = applyBp(accommodation, discount.discountBp);
    if (d > 0) {
      lines.push({ label: discount.name, amountMinor: -d, kind: "discount" });
      subtotal -= d;
    }
  }

  if (settings.extraGuestThreshold && settings.extraGuestFeeMinor && guests > settings.extraGuestThreshold) {
    const extra = (guests - settings.extraGuestThreshold) * settings.extraGuestFeeMinor * nights.length;
    lines.push({ label: `Additional guests (${guests - settings.extraGuestThreshold} × ${nights.length} nights)`, amountMinor: extra, kind: "fee" });
    subtotal += extra;
  }
  if (settings.cleaningFeeMinor) {
    lines.push({ label: "Cleaning fee", amountMinor: settings.cleaningFeeMinor, kind: "fee" });
    subtotal += settings.cleaningFeeMinor;
  }
  if (settings.serviceChargeBp > 0) {
    const sc = applyBp(subtotal, settings.serviceChargeBp);
    lines.push({ label: "Service charge", amountMinor: sc, kind: "tax" });
    subtotal += sc;
  }
  if (settings.taxBp > 0) {
    const tax = applyBp(subtotal, settings.taxBp);
    lines.push({ label: "Taxes", amountMinor: tax, kind: "tax" });
    subtotal += tax;
  }

  return { status: "priced", currency: settings.currency, nights: nights.length, nightly, lines, totalMinor: subtotal, minNights };
}
