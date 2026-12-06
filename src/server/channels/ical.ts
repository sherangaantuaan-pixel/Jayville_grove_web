import crypto from "node:crypto";
import ICAL from "ical.js";
import { addDays } from "@/lib/booking/dates";

/** A normalised blocked period from an external calendar, as local property dates [start, end). */
export type ParsedEvent = { uid: string; start: string; end: string; summary: string | null; cancelled: boolean; hash: string };

function wallDate(t: ICAL.Time) {
  return `${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`;
}

/**
 * All-day → the date as written. UTC times (…Z) → converted to the property's local date.
 * Floating or zoned times → their wall-clock date (OTA feeds are written in the listing's zone),
 * so results never depend on the server's own time zone.
 */
function toLocalDate(t: ICAL.Time, timeZone: string): string {
  if (t.isDate) return wallDate(t);
  if (t.zone?.tzid === "UTC") {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(t.toJSDate());
  }
  return wallDate(t);
}

/** Keep only harmless, short summaries (OTA feeds may include guest names on some plans). */
function safeSummary(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const t = s.replace(/[\r\n\t]+/g, " ").trim();
  if (!t) return null;
  if (/^(reserved|not available|closed|airbnb \(not available\)|blocked|unavailable)/i.test(t)) return t.slice(0, 60);
  return "Reserved"; // anything else could be personal data — store a neutral label
}

export function parseIcs(text: string, timeZone = "Asia/Colombo"): ParsedEvent[] {
  let comp: ICAL.Component;
  try {
    comp = new ICAL.Component(ICAL.parse(text));
  } catch (e) {
    throw new Error(`The calendar file could not be read (${(e as Error).message.slice(0, 120)}).`);
  }
  if (comp.name !== "vcalendar") throw new Error("The file is not an iCalendar (VCALENDAR) document.");
  const out: ParsedEvent[] = [];
  for (const v of comp.getAllSubcomponents("vevent")) {
    const ev = new ICAL.Event(v);
    if (!ev.startDate) continue;
    const start = toLocalDate(ev.startDate, timeZone);
    let end = ev.endDate ? toLocalDate(ev.endDate, timeZone) : addDays(start, 1);
    if (!ev.startDate.isDate && ev.endDate && !ev.endDate.isDate) {
      // A timed event ending at/after a later local date occupies the nights before that date.
      if (end <= start) end = addDays(start, 1);
    }
    if (end <= start) end = addDays(start, 1);
    const status = String(v.getFirstPropertyValue("status") ?? "").toUpperCase();
    const summary = safeSummary(ev.summary);
    const uid = (ev.uid && String(ev.uid).trim()) || `nouid:${crypto.createHash("sha1").update(`${start}|${end}|${summary}`).digest("hex")}`;
    const cancelled = status === "CANCELLED";
    const hash = crypto.createHash("sha256").update(`${start}|${end}|${summary}|${cancelled}`).digest("hex").slice(0, 32);
    out.push({ uid: uid.slice(0, 500), start, end, summary, cancelled, hash });
  }
  // The same UID can appear more than once (recurrences / duplicated exports): key by uid + start in that case.
  const counts = new Map<string, number>();
  for (const e of out) counts.set(e.uid, (counts.get(e.uid) ?? 0) + 1);
  const seen = new Set<string>();
  const unique: ParsedEvent[] = [];
  for (const e of out) {
    const key = (counts.get(e.uid) ?? 0) > 1 ? `${e.uid}#${e.start}` : e.uid;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ ...e, uid: key.slice(0, 512) });
  }
  return unique;
}

// ── Export ───────────────────────────────────────────────────────────────────
const escapeText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** RFC 5545 line folding at 75 octets. */
function fold(line: string): string {
  const bytes = Buffer.from(line, "utf8");
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let i = 0;
  while (i < bytes.length) {
    let len = parts.length ? 74 : 75;
    while (len > 0 && i + len < bytes.length && (bytes[i + len] & 0xc0) === 0x80) len--; // don't split UTF-8 sequences
    parts.push(bytes.subarray(i, i + len).toString("utf8"));
    i += len;
  }
  return parts.join("\r\n ");
}

const icsDate = (iso: string) => iso.replace(/-/g, "");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function buildIcs({ name, events, now = new Date() }: { name: string; events: { uid: string; start: string; end: string; summary: string }[]; now?: Date }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jay Ville Grove//Availability//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${icsDate(e.start)}`,
      `DTEND;VALUE=DATE:${icsDate(e.end)}`,
      `SUMMARY:${escapeText(e.summary)}`,
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
