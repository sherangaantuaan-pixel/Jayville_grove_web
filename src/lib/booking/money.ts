/**
 * Money is always an integer number of MINOR units (e.g. LKR cents) plus an explicit currency.
 * No floating-point arithmetic is used for financial values.
 */
export type Minor = number;

export function assertMinor(v: number): Minor {
  if (!Number.isSafeInteger(v)) throw new Error(`Invalid money amount: ${v}`);
  return v;
}

/** Percentage in basis points (1% = 100 bp), rounded half-up, using BigInt to avoid overflow. */
export function applyBp(amount: Minor, bp: number): Minor {
  if (!Number.isInteger(bp) || bp < 0) throw new Error(`Invalid basis points: ${bp}`);
  const a = BigInt(assertMinor(amount));
  const sign = a < 0n ? -1n : 1n;
  const v = (a * sign * BigInt(bp) + 5000n) / 10000n;
  return Number(v * sign);
}

/**
 * Parses an owner-typed amount like "45,000", "45000.5" or "LKR 1,250.75" into minor units.
 * Returns null for anything ambiguous. Exactly 2 decimal places for currencies with cents.
 */
export function parseMoney(input: string, decimals = 2): Minor | null {
  const cleaned = input.trim().replace(/^[A-Za-z]{3}\s*/, "").replace(/[,\s]/g, "");
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const minor = BigInt(whole) * 10n ** BigInt(decimals) + BigInt((frac + "00").slice(0, decimals) || "0");
  const n = Number(minor);
  return Number.isSafeInteger(n) ? n : null;
}

export function formatMoney(minor: Minor | null | undefined, currency = "LKR"): string {
  if (minor == null) return "—";
  const whole = minor % 100 === 0;
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })
    .format(minor / 100)
    .replace(/ /g, " ");
}

/** Minor units → plain decimal string for inputs and CSV ("45000.00"). */
export function toDecimalString(minor: Minor): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function percentToBp(input: string): number | null {
  const t = input.trim().replace(/%$/, "");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const bp = Number(w) * 100 + Number((f + "00").slice(0, 2));
  return bp <= 10000 ? bp : null;
}

export function bpToPercent(bp: number): string {
  return `${(bp / 100).toFixed(bp % 100 === 0 ? 0 : 2)}%`;
}
