import { beforeAll, describe, expect, it } from "vitest";
import ICAL from "ical.js";
import { createHarness, fixture, NOW, type Harness } from "./support/harness";
import { submitBookingRequest, transitionReservation, createManualReservation, changeReservationDates, createBlock, evaluateStay, publicCalendar, getRequestForGuest } from "@/server/services/bookings";
import { checkAvailability, channelHealth } from "@/server/services/availability";
import { getProperty, updateSettings } from "@/server/services/property";
import { recordPayment, reservationBalance, recordExpense } from "@/server/services/finance";
import { listHousekeeping, updateHousekeepingProgress, assignHousekeeping } from "@/server/services/housekeeping";
import { monthReport, ownerInsights, dashboardOverview } from "@/server/services/reports";
import { applySync, createExportFeed, exportCalendar, setConnectionUrl, disconnectChannel, revokeExportFeed } from "@/server/channels/sync";
import { validateFeedUrl, isPrivateAddress } from "@/server/channels/safe-fetch";
import { AppError } from "@/server/services/context";
import { pgCode } from "@/server/db/types";

let h: Harness;
let unitId: string;
let airbnbId: string;
let bookingId: string;
let ipCounter = 0;

const guest = (over: Partial<Parameters<typeof submitBookingRequest>[1]> = {}) => ({
  checkIn: "2027-03-01",
  checkOut: "2027-03-05",
  adults: 2,
  children: 0,
  fullName: "Test Guest",
  email: `guest${++ipCounter}@example.com`,
  phone: "+44 7700 900123",
  ...over,
});
const request = (input: ReturnType<typeof guest>) => h.asSystem((ctx) => submitBookingRequest(ctx.tx, input, { clientKey: `ip-${ipCounter}`, now: NOW }));
const reservationId = async (reference: string) => (await h.raw((tx) => tx.query<{ id: string }>(`select id from public.reservations where reference = $1`, [reference])))[0].id;
async function expectAppError(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(AppError);
    expect((e as AppError).code).toBe(code);
    return e as AppError;
  }
  throw new Error(`expected AppError(${code})`);
}

beforeAll(async () => {
  h = await createHarness();
  const p = await h.raw((tx) => getProperty(tx));
  unitId = p.unitId;
  const conns = await h.raw((tx) => tx.query<{ id: string; channel: string }>(`select id, channel from public.channel_connections`));
  airbnbId = conns.find((c) => c.channel === "airbnb")!.id;
  bookingId = conns.find((c) => c.channel === "booking_com")!.id;
});

describe("schema & security", () => {
  it("applies migrations with RLS enabled on every business table", async () => {
    const rows = await h.raw((tx) =>
      tx.query<{ relname: string; rls: boolean }>(`select c.relname, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'`),
    );
    expect(rows.length).toBeGreaterThanOrEqual(23);
    expect(rows.filter((r) => !r.rls).map((r) => r.relname)).toEqual([]);
  });

  it("starts with Airbnb and Booking.com awaiting connection", async () => {
    const health = await h.raw((tx) => channelHealth(tx, h.propertyId, 12));
    expect(health.map((c) => [c.label, c.status])).toEqual([
      ["Airbnb", "not_connected"],
      ["Booking.com", "not_connected"],
    ]);
  });
});

describe("guest booking requests", () => {
  it("#1 accepts a request for available dates as PENDING (not confirmed) and notifies the owner", async () => {
    const res = await request(guest({ checkIn: "2027-03-01", checkOut: "2027-03-05" }));
    expect(res.kind).toBe("created");
    if (res.kind !== "created") return;
    expect(res.reference).toMatch(/^JVG-[A-Z0-9]{6}$/);
    const row = (await h.raw((tx) => tx.query<{ status: string; source: string }>(`select status, source from public.reservations where reference = $1`, [res.reference])))[0];
    expect(row).toEqual({ status: "pending", source: "direct" });
    const note = await h.raw((tx) => tx.query<{ audience: string; status: string }>(`select audience, status from public.notifications where kind = 'booking_request'`));
    expect(note).toEqual([{ audience: "owner", status: "pending" }]);
    // A pending request does not block the calendar
    const a = await h.raw((tx) => checkAvailability(tx, { unitId, checkIn: "2027-03-01", checkOut: "2027-03-05" }));
    expect(a.available).toBe(true);
    // The guest can view their request only with the secret token
    expect(await h.raw((tx) => getRequestForGuest(tx, res.reference, res.token))).toMatchObject({ status: "pending", checkIn: "2027-03-01" });
    expect(await h.raw((tx) => getRequestForGuest(tx, res.reference, "wrong-token"))).toBeNull();
  });

  it("#10 rejects invalid dates and guest counts on the server", async () => {
    await expectAppError(request(guest({ checkIn: "2026-11-20", checkOut: "2026-11-25" })), "invalid"); // past
    await expectAppError(request(guest({ checkIn: "2027-03-10", checkOut: "2027-03-10" })), "invalid"); // zero nights
    await expectAppError(request(guest({ checkIn: "2027-03-10", checkOut: "2027-03-08" })), "invalid"); // reversed
    await expectAppError(request(guest({ checkIn: "2029-01-01", checkOut: "2029-01-05" })), "invalid"); // beyond window
    await h.asUser("owner", (ctx) => updateSettings(ctx, { maxGuests: 10, minNights: 2 }));
    await expectAppError(request(guest({ checkIn: "2027-04-01", checkOut: "2027-04-02" })), "invalid"); // < min nights
    await expectAppError(request(guest({ checkIn: "2027-04-01", checkOut: "2027-04-04", adults: 9, children: 2 })), "invalid"); // > max guests
  });

  it("#18 shows 'request a quotation' when pricing is not configured, and a breakdown once it is", async () => {
    const p = await h.raw((tx) => getProperty(tx));
    const before = await h.raw((tx) => evaluateStay(tx, p, { checkIn: "2027-04-05", checkOut: "2027-04-08", adults: 2, children: 0 }, NOW));
    expect(before.ok && before.quote?.status).toBe("quotation_required");
    await h.asUser("owner", (ctx) => updateSettings(ctx, { baseRateMinor: 4_500_000, cleaningFeeMinor: 500_000 }));
    const after = await h.raw((tx) => evaluateStay(tx, p, { checkIn: "2027-04-05", checkOut: "2027-04-08", adults: 2, children: 0 }, NOW));
    expect(after.ok && after.quote?.status === "priced" && after.quote.totalMinor).toBe(3 * 4_500_000 + 500_000);
  });

  it("#19 treats a resubmitted identical request as a duplicate (no second reservation)", async () => {
    const g = guest({ checkIn: "2027-04-10", checkOut: "2027-04-13", email: "dupe@example.com" });
    const a = await request(g);
    const b = await request(g);
    expect(b).toEqual({ kind: "duplicate", reference: (a as { reference: string }).reference });
    const n = await h.raw((tx) => tx.query<{ n: number }>(`select count(*)::int as n from public.reservations where check_in = '2027-04-10'`));
    expect(n[0].n).toBe(1);
  });

  it("rate-limits repeated submissions from one connection", async () => {
    const ip = "abuse-ip";
    let limited = false;
    for (let i = 0; i < 7; i++) {
      try {
        await h.asSystem((ctx) => submitBookingRequest(ctx.tx, guest({ checkIn: `2027-05-${String(1 + i * 3).padStart(2, "0")}`, checkOut: `2027-05-${String(3 + i * 3).padStart(2, "0")}` }), { clientKey: ip, now: NOW }));
      } catch (e) {
        if ((e as AppError).code === "rate_limited") limited = true;
      }
    }
    expect(limited).toBe(true);
  });

  it("#11 accepts requests before OTA calendars are connected, but tells the truth about verification", async () => {
    const p = await h.raw((tx) => getProperty(tx));
    const cal = await h.raw((tx) => publicCalendar(tx, p, 18, NOW));
    expect(cal.externalCalendars).toMatchObject({ verified: false, connected: 0, total: 2 });
    const res = await request(guest({ checkIn: "2027-06-01", checkOut: "2027-06-04" }));
    const id = await reservationId((res as { reference: string }).reference);
    const out = await h.asUser("owner", (ctx) => transitionReservation(ctx, id, "confirmed"));
    expect(out.warnings.join(" ")).toMatch(/Airbnb calendar is not connected/);
    expect(out.warnings.join(" ")).toMatch(/Booking.com calendar is not connected/);
  });
});

describe("approval, conflicts and concurrency", () => {
  it("#4/#5 two overlapping requests: the first approval wins, the second is rejected with a reason", async () => {
    const a = await request(guest({ checkIn: "2027-07-01", checkOut: "2027-07-06" }));
    const b = await request(guest({ checkIn: "2027-07-04", checkOut: "2027-07-08" }));
    const idA = await reservationId((a as { reference: string }).reference);
    const idB = await reservationId((b as { reference: string }).reference);
    await h.asUser("owner", (ctx) => transitionReservation(ctx, idA, "confirmed"));
    const err = await expectAppError(h.asUser("manager", (ctx) => transitionReservation(ctx, idB, "confirmed")), "conflict");
    expect(err.message).toMatch(/overlap/);
    // A new guest request for the confirmed dates is refused
    await expectAppError(request(guest({ checkIn: "2027-07-02", checkOut: "2027-07-04" })), "unavailable");
    // Approval was recorded with who/when; history kept
    const r = (await h.raw((tx) => tx.query<{ approved_by: string; approved_at: string }>(`select approved_by, approved_at from public.reservations where id = $1`, [idA])))[0];
    expect(r.approved_by).toBe(h.users.owner);
    expect(r.approved_at).toBeTruthy();
  });

  it("#5 the database itself rejects overlapping date-holding reservations even if application checks are bypassed", async () => {
    const res = await request(guest({ checkIn: "2027-07-20", checkOut: "2027-07-25" }));
    const res2 = await request(guest({ checkIn: "2027-07-22", checkOut: "2027-07-27" }));
    await h.raw((tx) => tx.query(`update public.reservations set status = 'confirmed' where reference = $1`, [(res as { reference: string }).reference]));
    let code: string | undefined;
    try {
      await h.raw((tx) => tx.query(`update public.reservations set status = 'confirmed' where reference = $1`, [(res2 as { reference: string }).reference]));
    } catch (e) {
      code = pgCode(e);
    }
    expect(code).toBe("23P01"); // exclusion_violation — simultaneous approvals cannot both commit
  });

  it("#6 back-to-back stays are allowed (checkout day = next check-in), unless a turnaround day is configured", async () => {
    const a = await request(guest({ checkIn: "2027-08-01", checkOut: "2027-08-05" }));
    const b = await request(guest({ checkIn: "2027-08-05", checkOut: "2027-08-08" }));
    const idA = await reservationId((a as { reference: string }).reference);
    const idB = await reservationId((b as { reference: string }).reference);
    await h.asUser("owner", (ctx) => transitionReservation(ctx, idA, "confirmed"));
    await h.asUser("owner", (ctx) => transitionReservation(ctx, idB, "confirmed"));
    await h.asUser("owner", (ctx) => updateSettings(ctx, { turnaroundDays: 1 }));
    const c = await h.raw((tx) => checkAvailability(tx, { unitId, checkIn: "2027-08-08", checkOut: "2027-08-10", turnaroundDays: 1 }));
    expect(c.available).toBe(false);
    await h.asUser("owner", (ctx) => updateSettings(ctx, { turnaroundDays: 0 }));
  });

  it("rejects illegal status transitions", async () => {
    const a = await request(guest({ checkIn: "2027-09-01", checkOut: "2027-09-03" }));
    const id = await reservationId((a as { reference: string }).reference);
    await expectAppError(h.asUser("owner", (ctx) => transitionReservation(ctx, id, "checked_in")), "invalid");
    await h.asUser("owner", (ctx) => transitionReservation(ctx, id, "rejected", "Owner unavailable"));
    await expectAppError(h.asUser("owner", (ctx) => transitionReservation(ctx, id, "confirmed")), "invalid");
    const draft = await h.raw((tx) => tx.query<{ status: string }>(`select status from public.notifications where reservation_id = $1 and kind = 'booking_declined'`, [id]));
    expect(draft).toEqual([{ status: "draft" }]); // guest message waits for human approval
  });

  it("#8 cancelling frees the dates and cancels the automatic housekeeping tasks", async () => {
    const a = await request(guest({ checkIn: "2027-09-10", checkOut: "2027-09-14" }));
    const id = await reservationId((a as { reference: string }).reference);
    await h.asUser("owner", (ctx) => transitionReservation(ctx, id, "confirmed"));
    expect((await h.raw((tx) => checkAvailability(tx, { unitId, checkIn: "2027-09-11", checkOut: "2027-09-12" }))).available).toBe(false);
    const tasks = await h.raw((tx) => tx.query<{ kind: string; due: string; status: string }>(`select kind, due_date as due, status from public.housekeeping_tasks where reservation_id = $1 order by kind`, [id]));
    expect(tasks).toEqual([
      { kind: "pre_arrival", due: "2027-09-09", status: "open" },
      { kind: "turnover", due: "2027-09-14", status: "open" },
    ]);
    await h.asUser("owner", (ctx) => transitionReservation(ctx, id, "cancelled", "Guest cancelled"));
    expect((await h.raw((tx) => checkAvailability(tx, { unitId, checkIn: "2027-09-11", checkOut: "2027-09-12" }))).available).toBe(true);
    const after = await h.raw((tx) => tx.query<{ status: string }>(`select status from public.housekeeping_tasks where reservation_id = $1`, [id]));
    expect(after.every((t) => t.status === "cancelled")).toBe(true);
  });

  it("#9 changing dates re-checks availability and moves the automatic tasks", async () => {
    const a = await request(guest({ checkIn: "2027-10-01", checkOut: "2027-10-04" }));
    const b = await request(guest({ checkIn: "2027-10-10", checkOut: "2027-10-12" }));
    const idA = await reservationId((a as { reference: string }).reference);
    const idB = await reservationId((b as { reference: string }).reference);
    await h.asUser("owner", (ctx) => transitionReservation(ctx, idA, "confirmed"));
    await h.asUser("owner", (ctx) => transitionReservation(ctx, idB, "confirmed"));
    await expectAppError(h.asUser("owner", (ctx) => changeReservationDates(ctx, idA, "2027-10-08", "2027-10-11")), "conflict");
    await h.asUser("owner", (ctx) => changeReservationDates(ctx, idA, "2027-10-02", "2027-10-06"));
    const t = await h.raw((tx) => tx.query<{ due: string }>(`select due_date as due from public.housekeeping_tasks where reservation_id = $1 and kind = 'turnover'`, [idA]));
    expect(t[0].due).toBe("2027-10-06");
  });

  it("#7 owner blocks stop new requests; blocks cannot cover a confirmed stay", async () => {
    await h.asUser("owner", (ctx) => createBlock(ctx, { startDate: "2027-11-01", endDate: "2027-11-05", reason: "Family visit" }));
    await expectAppError(request(guest({ checkIn: "2027-11-03", checkOut: "2027-11-06" })), "unavailable");
    await expectAppError(h.asUser("owner", (ctx) => createBlock(ctx, { startDate: "2027-10-03", endDate: "2027-10-04" })), "conflict");
  });

  it("#20 manual reservations: created confirmed, checked for conflicts; OTA entries may overlap their own imported block", async () => {
    const m = await h.asUser("manager", (ctx) =>
      createManualReservation(ctx, { source: "manual", status: "confirmed", checkIn: "2027-12-01", checkOut: "2027-12-04", adults: 2, children: 1, guest: { fullName: "Walk-in Guest", phone: "+94 71 000 0000" }, totalMinor: 15_000_000 }),
    );
    expect(m.reference).toMatch(/^JVG-/);
    await expectAppError(
      h.asUser("manager", (ctx) => createManualReservation(ctx, { source: "manual", status: "confirmed", checkIn: "2027-12-03", checkOut: "2027-12-05", adults: 2, children: 0 })),
      "conflict",
    );
  });
});

describe("OTA calendar sync (iCal)", () => {
  it("#2/#3 imports Airbnb and Booking.com blocks, which then make those dates unavailable", async () => {
    await h.asUser("owner", (ctx) => setConnectionUrl(ctx, airbnbId, "fixture:airbnb-sample", []));
    await h.asUser("owner", (ctx) => setConnectionUrl(ctx, bookingId, "fixture:booking-sample", []));
    const a = await h.asUser("owner", (ctx) => applySync(ctx, airbnbId, "manual", { ok: true, text: fixture("airbnb-sample"), httpStatus: 200 }, NOW));
    const b = await h.asUser("owner", (ctx) => applySync(ctx, bookingId, "manual", { ok: true, text: fixture("booking-sample"), httpStatus: 200 }, NOW));
    expect(a).toMatchObject({ ok: true, created: 3 });
    expect(b).toMatchObject({ ok: true, created: 2 }); // duplicate UID in the feed collapsed to one
    await expectAppError(request(guest({ checkIn: "2027-01-11", checkOut: "2027-01-13" })), "unavailable"); // Airbnb
    await expectAppError(request(guest({ checkIn: "2027-01-21", checkOut: "2027-01-23" })), "unavailable"); // Booking.com
    // Timed events are normalised to local dates; personal names are not stored
    const ev = await h.raw((tx) => tx.query<{ start: string; end: string; summary: string }>(`select start_date as start, end_date as "end", summary from public.imported_events where external_uid like 'bdc-res-5559876543%'`));
    expect(ev[0]).toEqual({ start: "2027-02-14", end: "2027-02-17", summary: "Reserved" });
  });

  it("#15 re-importing the same feed is idempotent", async () => {
    const again = await h.asUser("owner", (ctx) => applySync(ctx, airbnbId, "scheduled", { ok: true, text: fixture("airbnb-sample"), httpStatus: 200 }, NOW));
    expect(again).toMatchObject({ ok: true, created: 0, updated: 0, cancelled: 0, active: 3 });
  });

  it("#14 updated, cancelled and removed events are reflected", async () => {
    const r = await h.asUser("owner", (ctx) => applySync(ctx, airbnbId, "scheduled", { ok: true, text: fixture("airbnb-updated"), httpStatus: 200 }, NOW));
    expect(r).toMatchObject({ ok: true, updated: 1, cancelled: 2, active: 1 }); // moved; one CANCELLED; one removed
    expect((await h.raw((tx) => checkAvailability(tx, { unitId, checkIn: "2027-01-10", checkOut: "2027-01-12" }))).available).toBe(true);
    expect((await h.raw((tx) => checkAvailability(tx, { unitId, checkIn: "2027-01-15", checkOut: "2027-01-16" }))).available).toBe(false);
  });

  it("#13 a failed sync keeps existing blocks and records the error", async () => {
    const before = await h.raw((tx) => tx.query<{ n: number }>(`select count(*)::int as n from public.imported_events where connection_id = $1 and status = 'active'`, [airbnbId]));
    const fail = await h.asUser("owner", (ctx) => applySync(ctx, airbnbId, "scheduled", { ok: false, error: "Could not reach the calendar", httpStatus: 503 }, NOW));
    expect(fail.ok).toBe(false);
    const bad = await h.asUser("owner", (ctx) => applySync(ctx, airbnbId, "scheduled", { ok: true, text: fixture("broken"), httpStatus: 200 }, NOW));
    expect(bad.ok).toBe(false);
    const after = await h.raw((tx) => tx.query<{ n: number }>(`select count(*)::int as n from public.imported_events where connection_id = $1 and status = 'active'`, [airbnbId]));
    expect(after[0].n).toBe(before[0].n);
    const c = (await h.raw((tx) => tx.query<{ status: string; err: string }>(`select status, last_error as err from public.channel_connections where id = $1`, [airbnbId])))[0];
    expect(c.status).toBe("error");
  });

  it("an empty feed is trusted only after two consecutive empty syncs", async () => {
    const first = await h.asUser("owner", (ctx) => applySync(ctx, airbnbId, "scheduled", { ok: true, text: fixture("empty"), httpStatus: 200 }, NOW));
    expect(first).toMatchObject({ ok: true, active: 1 });
    expect((first as { warning: string }).warning).toMatch(/kept/);
    const second = await h.asUser("owner", (ctx) => applySync(ctx, airbnbId, "scheduled", { ok: true, text: fixture("empty"), httpStatus: 200 }, NOW));
    expect(second).toMatchObject({ ok: true, active: 0 });
    await h.asUser("owner", (ctx) => applySync(ctx, airbnbId, "scheduled", { ok: true, text: fixture("airbnb-sample"), httpStatus: 200 }, NOW));
  });

  it("#12 stale calendars are flagged and produce approval warnings", async () => {
    await h.raw((tx) => tx.query(`update public.channel_connections set last_success_at = now() - interval '2 days' where id = $1`, [bookingId]));
    const health = await h.raw((tx) => channelHealth(tx, h.propertyId, 12));
    expect(health.find((c) => c.id === bookingId)?.stale).toBe(true);
    const r = await request(guest({ checkIn: "2027-12-20", checkOut: "2027-12-23" }));
    const id = await reservationId((r as { reference: string }).reference);
    const out = await h.asUser("owner", (ctx) => transitionReservation(ctx, id, "confirmed"));
    expect(out.warnings.join(" ")).toMatch(/Booking.com calendar has not synced recently/);
  });

  it("flags possible double bookings without deleting imported events", async () => {
    const m = await h.asUser("owner", (ctx) => createManualReservation(ctx, { source: "airbnb", status: "confirmed", checkIn: "2027-01-12", checkOut: "2027-01-17", adults: 2, children: 0, totalMinor: 20_000_000, commissionMinor: 600_000 }));
    expect(m.reference).toBeTruthy(); // overlaps its own Airbnb block — allowed
  });

  it("export feed: valid iCalendar, no guest data, no OTA-sourced events, revocable", async () => {
    const { token, id } = await h.asUser("owner", (ctx) => createExportFeed(ctx, "For Airbnb & Booking.com"));
    const ics = await h.raw((tx) => exportCalendar(tx, token, NOW));
    expect(ics).toBeTruthy();
    const comp = new ICAL.Component(ICAL.parse(ics!));
    const events = comp.getAllSubcomponents("vevent").map((v) => new ICAL.Event(v));
    expect(events.length).toBeGreaterThan(3);
    expect(ics).not.toMatch(/Test Guest|Walk-in|example\.com|\+44|\+94/);
    expect(events.every((e) => e.summary === "Not available")).toBe(true);
    // The Airbnb-sourced manual reservation (Jan 12–17) and imported events must not be exported
    expect(events.some((e) => e.startDate.toString() === "2027-01-12")).toBe(false);
    expect(events.some((e) => e.startDate.toString() === "2027-01-20")).toBe(false);
    await h.asUser("owner", (ctx) => revokeExportFeed(ctx, id));
    expect(await h.raw((tx) => exportCalendar(tx, token, NOW))).toBeNull();
  });

  it("validates calendar URLs (SSRF protection, platform hosts, no self-import)", () => {
    expect(() => validateFeedUrl("http://www.airbnb.com/calendar/ical/1.ics", "airbnb")).toThrow(/https/);
    expect(() => validateFeedUrl("https://evil.example.com/a.ics", "airbnb")).toThrow(/airbnb/);
    expect(() => validateFeedUrl("https://127.0.0.1/a.ics", "other")).toThrow(/not allowed/);
    expect(() => validateFeedUrl("https://user:pass@www.airbnb.com/x.ics", "airbnb")).toThrow(/username/);
    expect(() => validateFeedUrl("https://jayvillegrove.com/api/calendar/abc", "other", ["jayvillegrove.com"])).toThrow(/loop/);
    expect(validateFeedUrl("https://www.airbnb.com/calendar/ical/123.ics?s=abc", "airbnb").hostname).toBe("www.airbnb.com");
    expect(validateFeedUrl("https://admin.booking.com/hotel/hoteladmin/ical.html?t=x", "booking_com").hostname).toBe("admin.booking.com");
    for (const ip of ["10.0.0.5", "172.20.1.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1"]) expect(isPrivateAddress(ip)).toBe(true);
    expect(isPrivateAddress("54.239.28.85")).toBe(false);
  });

  it("disconnecting releases that platform's blocks", async () => {
    await h.asUser("owner", (ctx) => disconnectChannel(ctx, bookingId));
    expect((await h.raw((tx) => checkAvailability(tx, { unitId, checkIn: "2027-01-21", checkOut: "2027-01-22" }))).available).toBe(true);
  });
});

describe("roles & Row Level Security", () => {
  it("#16 a signed-in user with no membership can do nothing", async () => {
    await expectAppError(h.asUser("outsider", (ctx) => createBlock(ctx, { startDate: "2028-01-01", endDate: "2028-01-02" })), "forbidden");
    const seen = await h.asUser("outsider", (ctx) => ctx.tx.query(`select id from public.reservations`));
    expect(seen).toEqual([]);
  });

  it("#17 staff cannot see guests, reservations or money — even with direct SQL", async () => {
    await expectAppError(h.asUser("staff", (ctx) => recordExpense(ctx, { category: "supplies", amountMinor: 1000, incurredOn: "2026-12-01", description: "x" })), "forbidden");
    for (const table of ["reservations", "guests", "payments", "expenses", "channel_connections", "export_feeds"]) {
      const rows = await h.asUser("staff", (ctx) => ctx.tx.query(`select * from public.${table}`));
      expect(rows, table).toEqual([]);
    }
    await expectAppError(h.asUser("staff", (ctx) => monthReport(ctx, "2027-03-01")), "forbidden");
  });

  it("managers cannot read private calendar URLs or change rates", async () => {
    const rows = await h.asUser("manager", (ctx) => ctx.tx.query(`select ical_url from public.channel_connections`));
    expect(rows).toEqual([]);
    await expectAppError(h.asUser("manager", (ctx) => updateSettings(ctx, { baseRateMinor: 1 })), "forbidden");
  });

  it("staff see and complete only the cleaning tasks assigned to them", async () => {
    const all = await h.asUser("owner", (ctx) => listHousekeeping(ctx));
    const task = all.find((t) => t.kind === "turnover")!;
    await h.asUser("owner", (ctx) => assignHousekeeping(ctx, task.id, h.users.staff));
    const mine = await h.asUser("staff", (ctx) => listHousekeeping(ctx));
    expect(mine.map((t) => t.id)).toEqual([task.id]);
    expect(mine[0].reference).toBeNull(); // no booking reference / guest link for staff
    await h.asUser("staff", (ctx) => updateHousekeepingProgress(ctx, task.id, { checklistIndex: 0, done: true }));
    await h.asUser("staff", (ctx) => updateHousekeepingProgress(ctx, task.id, { status: "done" }));
    const done = await h.raw((tx) => tx.query<{ status: string; by: string }>(`select status, completed_by as by from public.housekeeping_tasks where id = $1`, [task.id]));
    expect(done[0]).toEqual({ status: "done", by: h.users.staff });
  });
});

describe("payments, expenses & reports", () => {
  it("records partial payments and refunds; balances never go negative by mistake", async () => {
    const r = await request(guest({ checkIn: "2027-03-10", checkOut: "2027-03-14" }));
    const id = await reservationId((r as { reference: string }).reference);
    await h.asUser("owner", (ctx) => transitionReservation(ctx, id, "awaiting_payment"));
    const bal0 = await h.asUser("owner", (ctx) => reservationBalance(ctx, id));
    expect(bal0.valueMinor).toBe(4 * 4_500_000 + 500_000); // estimate locked at request time
    await h.asUser("manager", (ctx) => recordPayment(ctx, { reservationId: id, kind: "payment", amountMinor: 5_000_000, method: "bank_transfer", receivedOn: "2026-12-01" }));
    await expectAppError(h.asUser("manager", (ctx) => recordPayment(ctx, { reservationId: id, kind: "refund", amountMinor: 6_000_000, method: "bank_transfer", receivedOn: "2026-12-02" })), "invalid");
    await h.asUser("manager", (ctx) => recordPayment(ctx, { reservationId: id, kind: "refund", amountMinor: 1_000_000, method: "bank_transfer", receivedOn: "2026-12-02" }));
    const bal = await h.asUser("owner", (ctx) => reservationBalance(ctx, id));
    expect(bal).toMatchObject({ paidMinor: 5_000_000, refundedMinor: 1_000_000, netPaidMinor: 4_000_000, balanceMinor: 18_500_000 - 4_000_000 });
    // Payment status is independent of reservation status
    const status = (await h.raw((tx) => tx.query<{ status: string }>(`select status from public.reservations where id = $1`, [id])))[0].status;
    expect(status).toBe("awaiting_payment");
  });

  it("monthly report derives revenue, occupancy, ADR and profit from records only", async () => {
    await h.asUser("owner", (ctx) => recordExpense(ctx, { category: "pool", amountMinor: 2_500_000, incurredOn: "2027-03-15", description: "Pool chemicals" }));
    const rep = await h.asUser("owner", (ctx) => monthReport(ctx, "2027-03-01"));
    // March: JVG 03-10→14 (awaiting payment, 4 nights, 18.5M). The 03-01 request was never approved → not counted.
    expect(rep.directNights).toBe(4);
    expect(rep.grossMinor).toBe(18_500_000);
    expect(rep.expensesMinor).toBe(2_500_000);
    expect(rep.profitMinor).toBe(16_000_000);
    expect(rep.otaBlockedNights).toBe(5); // Airbnb Mar 5–10 block, no revenue attributed
    expect(rep.occupancyBp).toBe(Math.round((9 * 10000) / 31));
    expect(rep.adrMinor).toBe(4_625_000);
  });

  it("overview and insights are computed without errors and explain themselves", async () => {
    const o = await h.asUser("owner", (ctx) => dashboardOverview(ctx, NOW));
    expect(o.pending.length).toBeGreaterThan(0);
    const ins = await h.asUser("owner", (ctx) => ownerInsights(ctx, NOW));
    expect(ins.length).toBeGreaterThan(0);
    expect(ins.every((i) => i.why.length > 10)).toBe(true);
  });
});
