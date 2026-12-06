import { describe, expect, it } from "vitest";
import { computeQuote, type PricingSettings } from "@/lib/booking/pricing";
import { applyBp, formatMoney, parseMoney, percentToBp } from "@/lib/booking/money";
import { eachNight, isISODate, isoWeekday, mergeRanges, rangesOverlap } from "@/lib/booking/dates";
import { canTransition } from "@/lib/booking/status";

const base: PricingSettings = {
  currency: "LKR",
  baseRateMinor: 4_500_000, // LKR 45,000
  weekendRateMinor: 5_500_000, // LKR 55,000 (Fri/Sat nights)
  weekendNights: [5, 6],
  cleaningFeeMinor: 500_000,
  extraGuestThreshold: 8,
  extraGuestFeeMinor: 250_000,
  serviceChargeBp: 1000, // 10%
  taxBp: 0,
  minNights: 2,
};

describe("dates", () => {
  it("validates ISO dates and weekdays", () => {
    expect(isISODate("2027-02-29")).toBe(false);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isoWeekday("2027-01-08")).toBe(5); // Friday
    expect(eachNight("2027-01-08", "2027-01-11")).toEqual(["2027-01-08", "2027-01-09", "2027-01-10"]);
  });
  it("uses half-open overlap (checkout day is free)", () => {
    expect(rangesOverlap("2026-12-10", "2026-12-15", "2026-12-15", "2026-12-18")).toBe(false);
    expect(rangesOverlap("2026-12-10", "2026-12-15", "2026-12-14", "2026-12-18")).toBe(true);
    expect(mergeRanges([{ start: "2027-01-05", end: "2027-01-07" }, { start: "2027-01-01", end: "2027-01-05" }])).toEqual([{ start: "2027-01-01", end: "2027-01-07" }]);
  });
});

describe("money (integer minor units)", () => {
  it("parses owner input exactly", () => {
    expect(parseMoney("45,000")).toBe(4_500_000);
    expect(parseMoney("LKR 1,250.75")).toBe(125_075);
    expect(parseMoney("0.1")).toBe(10);
    expect(parseMoney("12.345")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(percentToBp("12.5")).toBe(1250);
  });
  it("rounds percentages half-up without floating point", () => {
    expect(applyBp(1005, 5000)).toBe(503);
    expect(applyBp(9_007_199_254_740, 9999)).toBe(9_006_298_534_815);
    expect(formatMoney(4_500_000)).toBe("LKR 45,000");
  });
});

describe("pricing engine", () => {
  it("returns a quotation request when no rate is configured", () => {
    const q = computeQuote({ checkIn: "2027-01-04", checkOut: "2027-01-07", guests: 4, settings: { ...base, baseRateMinor: null, weekendRateMinor: null }, rules: [] });
    expect(q.status).toBe("quotation_required");
  });
  it("enforces the minimum stay", () => {
    const q = computeQuote({ checkIn: "2027-01-04", checkOut: "2027-01-05", guests: 2, settings: base, rules: [] });
    expect(q.status).toBe("invalid");
  });
  it("prices weekday + weekend nights, cleaning, extra guests and service charge", () => {
    // Thu 7, Fri 8, Sat 9 nights → 45k + 55k + 55k = 155k; 10 guests (2 extra × 3 nights × 2.5k = 15k); cleaning 5k; SC 10% of 175k = 17.5k
    const q = computeQuote({ checkIn: "2027-01-07", checkOut: "2027-01-10", guests: 10, settings: base, rules: [] });
    expect(q.status).toBe("priced");
    if (q.status !== "priced") return;
    expect(q.lines.map((l) => [l.label, l.amountMinor])).toEqual([
      ["3 nights", 15_500_000],
      ["Additional guests (2 × 3 nights)", 1_500_000],
      ["Cleaning fee", 500_000],
      ["Service charge", 1_750_000],
    ]);
    expect(q.totalMinor).toBe(19_250_000);
  });
  it("applies seasonal rates by priority, their minimum stay, and the best length discount", () => {
    const rules = [
      { id: "s", name: "Festive season", kind: "rate" as const, startDate: "2026-12-20", endDate: "2027-01-05", nightlyRateMinor: 8_000_000, weekendRateMinor: null, minNights: 4, priority: 10 },
      { id: "d1", name: "Weekly stay discount", kind: "length_discount" as const, minNights: 7, discountBp: 1000 },
      { id: "d2", name: "Long stay discount", kind: "length_discount" as const, minNights: 14, discountBp: 1500 },
    ];
    const short = computeQuote({ checkIn: "2026-12-24", checkOut: "2026-12-26", guests: 2, settings: base, rules });
    expect(short.status).toBe("invalid"); // festive minimum 4 nights
    const q = computeQuote({ checkIn: "2027-01-01", checkOut: "2027-01-08", guests: 2, settings: { ...base, serviceChargeBp: 0, cleaningFeeMinor: null }, rules });
    if (q.status !== "priced") throw new Error("expected priced");
    // Jan 1–4 festive (4 × 80k = 320k); Jan 5,6,7 = Tue,Wed,Thu standard 45k → 135k; total 455k; 7 nights → 10% off
    expect(q.nightly.slice(0, 4).every((n) => n.source === "Festive season")).toBe(true);
    expect(q.lines.find((l) => l.kind === "discount")).toEqual({ label: "Weekly stay discount", amountMinor: -4_550_000, kind: "discount" });
    expect(q.totalMinor).toBe(40_950_000);
  });
});

describe("reservation state machine", () => {
  it("permits only real business transitions", () => {
    expect(canTransition("pending", "confirmed")).toBe(true);
    expect(canTransition("pending", "checked_in")).toBe(false);
    expect(canTransition("confirmed", "pending")).toBe(false);
    expect(canTransition("cancelled", "confirmed")).toBe(false);
    expect(canTransition("checked_in", "checked_out")).toBe(true);
  });
});
