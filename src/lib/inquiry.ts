import { activityLabel, isActivityId, type ActivityId } from "@/data/experiences";

export type InquiryData = {
  fullName: string;
  country: string;
  phone: string;
  email: string;
  checkIn: string; // yyyy-mm-dd
  checkOut: string; // yyyy-mm-dd
  guests: string;
  lookingFor: string;
  activities: ActivityId[];
  additional: string;
};

export const emptyInquiry: InquiryData = {
  fullName: "",
  country: "",
  phone: "",
  email: "",
  checkIn: "",
  checkOut: "",
  guests: "",
  lookingFor: "",
  activities: [],
  additional: "",
};

export type InquiryErrors = Partial<Record<keyof InquiryData, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Today's date as yyyy-mm-dd in the visitor's local time zone. */
export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d + days);
  return todayISO(date);
}

function isValidISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function validateInquiry(data: InquiryData, today = todayISO()): InquiryErrors {
  const errors: InquiryErrors = {};
  const name = data.fullName.trim();
  if (!name) errors.fullName = "Please enter your full name.";
  else if (name.length < 2) errors.fullName = "Please enter your full name.";

  const digits = data.phone.replace(/\D/g, "");
  if (!data.phone.trim()) errors.phone = "Please enter a WhatsApp or contact number.";
  else if (!/^[+\d\s().-]+$/.test(data.phone.trim()) || digits.length < 7 || digits.length > 15)
    errors.phone = "Please enter a valid phone number, including the country code (e.g. +44 …).";

  if (!data.email.trim()) errors.email = "Please enter your email address.";
  else if (!EMAIL_RE.test(data.email.trim())) errors.email = "Please enter a valid email address.";

  if (data.checkIn) {
    if (!isValidISODate(data.checkIn)) errors.checkIn = "Please choose a valid date.";
    else if (data.checkIn < today) errors.checkIn = "Check-in cannot be in the past.";
  }
  if (data.checkOut) {
    if (!isValidISODate(data.checkOut)) errors.checkOut = "Please choose a valid date.";
    else if (data.checkIn && isValidISODate(data.checkIn) && data.checkOut <= data.checkIn)
      errors.checkOut = "Check-out must be later than check-in.";
    else if (!data.checkIn && data.checkOut <= today) errors.checkOut = "Check-out must be a future date.";
  }
  if (data.checkOut && !data.checkIn && !errors.checkOut) errors.checkIn = "Please add a check-in date as well.";

  if (data.guests) {
    const n = Number(data.guests);
    if (!Number.isInteger(n) || n < 1 || n > 50) errors.guests = "Please enter a number of guests.";
  }

  if (data.lookingFor.length > 1500) errors.lookingFor = "Please keep this under 1,500 characters.";
  if (data.additional.length > 2000) errors.additional = "Please keep this under 2,000 characters.";
  return errors;
}

export function sanitizeActivities(values: unknown): ActivityId[] {
  if (!Array.isArray(values)) return [];
  const out: ActivityId[] = [];
  for (const v of values) if (typeof v === "string" && isActivityId(v) && !out.includes(v)) out.push(v);
  return out;
}

/** Formats yyyy-mm-dd as "Saturday, 12 December 2026" without time-zone drift. */
export function formatDate(iso: string) {
  if (!isValidISODate(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(y, m - 1, d),
  );
}

export function nights(checkIn: string, checkOut: string) {
  if (!isValidISODate(checkIn) || !isValidISODate(checkOut)) return null;
  const a = Date.UTC(...(checkIn.split("-").map(Number) as [number, number, number]));
  const b = Date.UTC(...(checkOut.split("-").map(Number) as [number, number, number]));
  const n = Math.round((b - a) / 86_400_000);
  return n > 0 ? n : null;
}

/** Builds the plain-text inquiry. Optional fields are included only when filled in. */
export function buildInquiryMessage(data: InquiryData, venue = "Jay Ville Grove") {
  const lines: string[] = [];
  lines.push(`Hello ${venue},`, "", "I would like to inquire about staying at your villa.", "");
  lines.push(`Name: ${data.fullName.trim()}`);
  if (data.country.trim()) lines.push(`Country: ${data.country.trim()}`);
  lines.push(`Contact Number: ${data.phone.trim()}`);
  lines.push(`Email: ${data.email.trim()}`);

  const stay: string[] = [];
  if (data.checkIn) stay.push(`Check-in: ${formatDate(data.checkIn)}`);
  if (data.checkOut) stay.push(`Check-out: ${formatDate(data.checkOut)}`);
  const n = nights(data.checkIn, data.checkOut);
  if (n) stay.push(`Nights: ${n}`);
  if (data.guests) stay.push(`Guests: ${data.guests}`);
  if (stay.length) lines.push("", ...stay);

  if (data.activities.length) {
    lines.push("", "Interested Experiences:");
    for (const a of data.activities) lines.push(`- ${activityLabel(a)}`);
  }
  if (data.lookingFor.trim()) lines.push("", "What I am looking for:", data.lookingFor.trim());
  if (data.additional.trim()) lines.push("", "Additional Requests:", data.additional.trim());

  lines.push("", "Please let me know the availability and further details.", "", "Thank you.");
  return lines.join("\n");
}

/**
 * Normalises a configured WhatsApp number to the digits wa.me expects.
 * Returns null for anything that is not a plausible international number,
 * so the site never opens a broken WhatsApp link.
 */
export function normaliseWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.trim().replace(/[\s().-]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith("0")) return null; // local format without country code
  if (digits.length < 8 || digits.length > 15) return null; // E.164 bounds
  return digits;
}

export function buildWhatsAppUrl(number: string, message: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export const EMAIL_SUBJECT = "Jay Ville Grove — Stay & Experiences Inquiry";

/** Conservative limit — some mail clients and browsers truncate or reject longer mailto URLs. */
export const MAILTO_SAFE_LENGTH = 1800;

export function buildMailtoUrl(to: string, subject: string, body?: string) {
  const params = [`subject=${encodeURIComponent(subject)}`];
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${to}?${params.join("&")}`;
}

/** Returns the full mailto link, or a short one asking the guest to paste when the full one is too long. */
export function buildEmailHandoff(to: string, message: string) {
  const full = buildMailtoUrl(to, EMAIL_SUBJECT, message);
  if (full.length <= MAILTO_SAFE_LENGTH) return { url: full, truncated: false };
  const short = buildMailtoUrl(
    to,
    EMAIL_SUBJECT,
    "Hello Jay Ville Grove,\n\n[Your inquiry has been copied to your clipboard. Please paste it here before sending.]\n\nThank you.",
  );
  return { url: short, truncated: true };
}
