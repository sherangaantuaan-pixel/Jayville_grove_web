import dns from "node:dns";
import net from "node:net";
import fs from "node:fs/promises";
import path from "node:path";
import { Agent, fetch as undiciFetch } from "undici";

type UResponse = Awaited<ReturnType<typeof undiciFetch>>;

/**
 * SSRF-safe calendar fetcher.
 *  • HTTPS only, default port, no embedded credentials
 *  • Host must match the channel (airbnb.* / booking.com) unless the channel is "other"
 *  • Every resolved IP is checked at connect time (blocks private, loopback, link-local,
 *    CGNAT, multicast, metadata ranges — and DNS rebinding)
 *  • Manual redirect handling (max 3), each hop re-validated
 *  • 15 s timeout, 2 MB size cap, must look like an iCalendar document
 */
export type Channel = "airbnb" | "booking_com" | "other";

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;

export class FeedError extends Error {
  constructor(
    message: string,
    public httpStatus?: number,
  ) {
    super(message);
  }
}

function ipv4ToInt(ip: string) {
  return ip.split(".").reduce((a, o) => (a << 8) + Number(o), 0) >>> 0;
}
const V4_BLOCKS: [string, number][] = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];

export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const n = ipv4ToInt(ip);
    return V4_BLOCKS.some(([base, bits]) => (n >>> (32 - bits)) === (ipv4ToInt(base) >>> (32 - bits)));
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === "::" || v === "::1") return true;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    if (/^f[cd]/.test(v)) return true; // fc00::/7 unique local
    if (/^fe[89ab]/.test(v)) return true; // fe80::/10 link-local
    if (/^ff/.test(v)) return true; // multicast
    if (v.startsWith("64:ff9b:") || v.startsWith("2001:db8")) return true;
    return false;
  }
  return true;
}

const HOST_RULES: Record<Channel, RegExp | null> = {
  airbnb: /(^|\.)airbnb\.[a-z]{2,3}(\.[a-z]{2})?$/i,
  booking_com: /(^|\.)booking\.com$/i,
  other: null,
};

export function validateFeedUrl(raw: string, channel: Channel, ownHosts: string[] = []): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new FeedError("That does not look like a valid web address.");
  }
  if (url.protocol !== "https:") throw new FeedError("Calendar links must start with https://");
  if (url.username || url.password) throw new FeedError("Calendar links must not contain a username or password.");
  if (url.port && url.port !== "443") throw new FeedError("Calendar links must use the standard HTTPS port.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isPrivateAddress(host)) throw new FeedError("That address is not allowed.");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new FeedError("That address is not allowed.");
  const rule = HOST_RULES[channel];
  if (rule && !rule.test(host)) {
    throw new FeedError(channel === "airbnb" ? "Please paste the calendar export link from Airbnb (an airbnb.com address)." : "Please paste the calendar export link from Booking.com (a booking.com address).");
  }
  if (ownHosts.some((h) => h && host === h.toLowerCase()) || url.pathname.startsWith("/api/calendar/")) {
    throw new FeedError("That is this website's own calendar feed — importing it would create a loop.");
  }
  return url;
}

const safeLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as dns.LookupAddress[];
    if (!list.length || list.some((a) => isPrivateAddress(a.address))) {
      return callback(new Error("Blocked: the calendar host resolves to a private or reserved address."), "", 4);
    }
    if ((options as dns.LookupOptions)?.all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

let agent: Agent | null = null;
const getAgent = () => (agent ??= new Agent({ connect: { lookup: safeLookup, timeout: 10_000 }, headersTimeout: TIMEOUT_MS, bodyTimeout: TIMEOUT_MS }));

async function readLimited(res: UResponse): Promise<string> {
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES) throw new FeedError("The calendar file is too large.");
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new FeedError("The calendar file is too large.");
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

/** Development-only fixtures: "fixture:airbnb-sample" reads tests/fixtures/ics/airbnb-sample.ics. */
export function fixturesAllowed() {
  return process.env.NODE_ENV !== "production" && process.env.JVG_ALLOW_FIXTURES !== "0";
}

export async function fetchCalendar(raw: string, channel: Channel, ownHosts: string[] = []): Promise<{ text: string; httpStatus: number }> {
  if (raw.startsWith("fixture:")) {
    if (!fixturesAllowed()) throw new FeedError("Test fixtures are disabled in production.");
    const name = raw.slice(8);
    if (!/^[a-z0-9-]{1,60}$/.test(name)) throw new FeedError("Unknown fixture.");
    const text = await fs.readFile(path.join(process.cwd(), "tests", "fixtures", "ics", `${name}.ics`), "utf8").catch(() => {
      throw new FeedError("Unknown fixture.");
    });
    return { text, httpStatus: 200 };
  }
  let url = validateFeedUrl(raw, channel, ownHosts);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res: UResponse;
    try {
      res = await undiciFetch(url, {
        redirect: "manual",
        headers: { Accept: "text/calendar, text/plain;q=0.8", "User-Agent": "JayVilleGrove-CalendarSync/1.0" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        dispatcher: getAgent(), // enforces the safe DNS lookup on every connection
      });
    } catch (e) {
      const msg = (e as Error).name === "TimeoutError" ? "The calendar server did not respond in time." : (e as Error).cause instanceof Error ? ((e as Error).cause as Error).message : (e as Error).message;
      throw new FeedError(`Could not reach the calendar: ${msg}`);
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new FeedError("The calendar server sent an invalid redirect.", res.status);
      url = validateFeedUrl(new URL(loc, url).toString(), channel, ownHosts);
      continue;
    }
    if (res.status === 404 || res.status === 410) throw new FeedError("The calendar link was not found — it may have been reset on the platform.", res.status);
    if (res.status === 401 || res.status === 403) throw new FeedError("The platform refused access to this calendar link.", res.status);
    if (!res.ok) throw new FeedError(`The calendar server responded with an error (${res.status}).`, res.status);
    const text = await readLimited(res);
    if (!/^﻿?\s*BEGIN:VCALENDAR/i.test(text)) throw new FeedError("The link did not return a calendar (iCal) file.", res.status);
    return { text, httpStatus: res.status };
  }
  throw new FeedError("Too many redirects.");
}
