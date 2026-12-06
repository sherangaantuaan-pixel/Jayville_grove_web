/**
 * End-to-end acceptance test for the booking & management system.
 * Runs against a development server with a fresh local database:
 *   PGLITE_DIR=/tmp/jvg-e2e npx next dev -p 3200   (in one terminal)
 *   BASE=http://localhost:3200 node scripts/e2e-booking.mjs
 */
import { chromium } from "playwright";

const BASE = process.env.BASE || "http://localhost:3200";
const PASSWORD = process.env.DEV_LOGIN_PASSWORD || "jayville-dev-only";
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};
const iso = (d) => d.toISOString().slice(0, 10);
const plus = (n) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};

const browser = await chromium.launch();
const errors = [];

async function pickDates(page, checkIn, checkOut) {
  for (const d of [checkIn, checkOut]) {
    for (let i = 0; i < 14; i++) {
      if (await page.locator(`[data-date="${d}"]`).isVisible().catch(() => false)) break;
      await page.getByRole("button", { name: "Next month" }).click();
    }
    await page.locator(`[data-date="${d}"]`).click();
  }
}

async function login(context, email) {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/admin/login`, { timeout: 120000 });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 120000 }), page.getByRole("button", { name: "Sign in" }).click()]);
  return page;
}

// ── 1–7: guest books on a phone ──────────────────────────────────────────────
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
phone.setDefaultTimeout(90000);
const g = await phone.newPage();
g.on("pageerror", (e) => errors.push(e.message));
await g.goto(`${BASE}/`, { timeout: 180000 });
await g.getByRole("button", { name: "Open menu" }).click();
await g.locator("#mobile-menu").getByRole("link", { name: "Book Your Stay" }).click();
await g.waitForURL(/\/book$/, { timeout: 120000 });
check("1–2 Phone: Book Your Stay reachable from the menu", true);
const cin = plus(20);
const cout = plus(24);
await pickDates(g, cin, cout);
check("3 Selects check-in and check-out on the calendar", (await g.locator(`[data-date="${cout}"]`).getAttribute("aria-pressed")) === "true");
await g.getByRole("button", { name: "Check availability" }).click();
await g.getByText("These dates appear available").waitFor({ timeout: 60000 });
check("4 Availability checked against real local data", true);
const verifyNote = await g.getByText(/confirm availability personally|Airbnb and Booking.com calendars/).first().innerText();
check("5 Explains external calendar status honestly", /personally/.test(verifyNote), verifyNote.slice(0, 80));
check("Pricing not configured → quotation offered (no invented price)", await g.getByText(/Rates for these dates are confirmed personally/).isVisible());
await g.getByRole("button", { name: /Request a quotation|Continue to request/ }).click();
await g.fill("#b-fullName", "E2E Guest");
await g.fill("#b-email", "e2e.guest@example.com");
await g.fill("#b-phone", "+44 7700 900555");
await g.fill("#b-specialRequests", "Late arrival");
await g.check('input[name="acceptTerms"]');
await g.waitForTimeout(2600); // spam guard: forms submitted instantly are refused
await g.getByRole("button", { name: "Send booking request" }).click();
await g.waitForURL(/\/book\/request\/JVG-/, { timeout: 60000 });
const reference = g.url().match(/JVG-[A-Z0-9]{6}/)[0];
const ack = await g.locator("main").innerText();
check("6–7 Request submitted: reference + acknowledgement (not a confirmation)", /request received/i.test(ack) && /not yet a confirmed reservation/i.test(ack), reference);

// Duplicate submission
await g.goto(`${BASE}/book`);
await pickDates(g, cin, cout);
await g.getByRole("button", { name: "Check availability" }).click();
await g.getByText("These dates appear available").waitFor();
await g.getByRole("button", { name: /Request a quotation|Continue to request/ }).click();
await g.fill("#b-fullName", "E2E Guest");
await g.fill("#b-email", "e2e.guest@example.com");
await g.fill("#b-phone", "+44 7700 900555");
await g.check('input[name="acceptTerms"]');
await g.waitForTimeout(2600);
await g.getByRole("button", { name: "Send booking request" }).click();
await g.waitForURL(/duplicate=1/, { timeout: 60000 });
check("Duplicate request is recognised (no second booking)", g.url().includes(reference));

// Invalid input (server-side validation)
await g.goto(`${BASE}/book`);
await pickDates(g, plus(30), plus(33));
await g.getByRole("button", { name: "Check availability" }).click();
await g.getByText("These dates appear available").waitFor();
await g.getByRole("button", { name: /Request a quotation|Continue to request/ }).click();
await g.fill("#b-fullName", "X");
await g.fill("#b-email", "not-an-email");
await g.fill("#b-phone", "12");
await g.check('input[name="acceptTerms"]');
await g.waitForTimeout(2600);
await g.getByRole("button", { name: "Send booking request" }).click();
await g.locator("#b-email-err").waitFor({ timeout: 30000 });
check("Invalid guest details rejected with field errors", (await g.locator(".field-error").count()) >= 3);

// ── 8–11: owner approves on a phone ─────────────────────────────────────────
const ownerCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
ownerCtx.setDefaultTimeout(90000);
const anon = await ownerCtx.newPage();
await anon.goto(`${BASE}/admin/reservations`);
check("Unauthenticated visitor is sent to sign-in", anon.url().includes("/admin/login"));
const o = await login(ownerCtx, "owner@jayvillegrove.test");
check("8 Owner signs in to the dashboard", o.url().endsWith("/admin"));
const pendingText = await o.locator("main").innerText();
check("9 New request visible on the overview", pendingText.includes("E2E Guest"));
await o.goto(`${BASE}/admin/reservations?status=pending`);
await o.getByRole("link", { name: reference }).click();
o.once("dialog", (d) => d.accept());
await o.getByRole("button", { name: "Confirm booking" }).click();
await o.waitForURL(/notice=/, { timeout: 60000 });
const notice = await o.getByRole("status").first().innerText();
check("10 Owner approves the request", /Status updated/.test(notice) && (await o.locator("main").innerText()).includes("Confirmed"), notice.slice(0, 140));
check("Approval warns that OTA calendars are not connected", /not connected/i.test(notice));
await g.goto(`${BASE}/book`);
for (let i = 0; i < 14; i++) {
  if (await g.locator(`[data-date="${plus(21)}"]`).isVisible().catch(() => false)) break;
  await g.getByRole("button", { name: "Next month" }).click();
}
check("11 Confirmed dates immediately unavailable on the website", ((await g.locator(`[data-date="${plus(21)}"]`).getAttribute("aria-label")) ?? "").includes("unavailable"));
const draft = await o.locator("main").innerText();
check("Guest confirmation prepared as a DRAFT for review (not auto-sent)", /booking approved/i.test(draft) && /draft/i.test(draft));

// ── 12–16 on desktop ────────────────────────────────────────────────────────
const desk = await browser.newContext({ viewport: { width: 1366, height: 900 } });
desk.setDefaultTimeout(90000);
const d = await login(desk, "owner@jayvillegrove.test");
d.on("dialog", (x) => x.accept());
await d.goto(`${BASE}/admin/calendar`);
await d.fill("#startDate", plus(40));
await d.fill("#endDate", plus(43));
await d.fill("#reason", "Family visit");
await d.getByRole("button", { name: "Block these dates" }).click();
await d.waitForURL(/notice=/);
check("12 Owner blocks dates", (await d.getByRole("status").innerText()).includes("Dates blocked"));

await d.goto(`${BASE}/admin/reservations/new`);
await d.fill("#checkIn", plus(50));
await d.fill("#checkOut", plus(53));
await d.selectOption("#source", "booking_com");
await d.fill("#guestName", "OTA Guest");
await d.fill("#total", "150,000");
await d.fill("#commission", "22,500");
await d.getByRole("button", { name: "Save reservation" }).click();
await d.waitForURL(/\/admin\/reservations\/[0-9a-f-]{36}\?notice=/, { timeout: 60000 });
check("13 Owner adds a manual reservation", (await d.getByRole("status").innerText()).includes("added"));
await d.fill("#amount", "50,000");
await d.getByRole("button", { name: "Record" }).click();
await d.waitForURL(/notice=Payment/);
check("14a Guest payment recorded; balance updates", (await d.locator("main").innerText()).includes("LKR 100,000"));
await d.goto(`${BASE}/admin/finance`);
await d.fill("#amount", "12,000");
await d.fill("#description", "Pool chemicals");
await d.getByRole("button", { name: "Save expense" }).click();
await d.waitForURL(/notice=Expense/);
check("14b Expense recorded", (await d.locator("main").innerText()).includes("Pool chemicals"));

await d.goto(`${BASE}/admin/housekeeping`);
const firstTask = d.locator("form").filter({ has: d.locator('select[name="assignedTo"]') }).first();
await firstTask.locator('select[name="assignedTo"]').selectOption({ label: "Housekeeping Staff (dev)" });
await firstTask.getByRole("button", { name: "Assign" }).click();
await d.waitForURL(/notice=Task/);
check("15 Owner assigns a cleaning task", (await d.locator("main").innerText()).includes("Assigned to Housekeeping Staff"));

await d.goto(`${BASE}/admin/reports`);
const rep = await d.locator("main").innerText();
check("16 Reports show real figures (revenue, occupancy, expenses)", /occupancy/i.test(rep) && /LKR/.test(rep), rep.slice(0, 300).replace(/\n/g, " | "));
const csv = await d.request.get(`${BASE}/admin/reports/export?type=reservations`);
check("CSV export available to the owner", csv.status() === 200 && (await csv.text()).includes("Reference"));

// ── 17–20 channel integrations ──────────────────────────────────────────────
await d.goto(`${BASE}/admin/channels`);
const ch = await d.locator("main").innerText();
check("17–18 Airbnb and Booking.com shown as awaiting connection", (ch.match(/Awaiting calendar URL/g) || []).length === 2);
const airbnbCard = d.locator("section").filter({ hasText: "Airbnb" }).first();
await airbnbCard.locator('input[name="url"]').fill("https://evil.example.com/cal.ics");
await airbnbCard.getByRole("button", { name: "Save link" }).click();
await d.waitForURL(/error=/);
check("Non-Airbnb / unsafe calendar link rejected", (await d.locator("main [role=alert]").first().innerText()).includes("airbnb"));
await airbnbCard.locator('input[name="url"]').fill("fixture:airbnb-sample");
await airbnbCard.getByRole("button", { name: "Save link" }).click();
await d.waitForURL(/notice=/);
check("19 Calendar link added later without code changes", (await d.getByRole("status").innerText()).includes("saved"));
await d.locator("section").filter({ hasText: "Airbnb" }).first().getByRole("button", { name: "Sync now" }).click();
await d.waitForURL(/notice=[^&]*synced/);
const syncMsg = await d.getByRole("status").innerText();
check("20a Development fixture imported via the sync engine", /Airbnb synced: 3 new/.test(syncMsg), syncMsg.slice(0, 160));
await d.getByRole("button", { name: "Create export link" }).click();
await d.waitForURL(/notice=/);
const feedUrl = (await d.locator("p.font-mono").innerText()).trim();
const ics = await (await d.request.get(feedUrl)).text();
check("20b Export feed is valid iCal and contains no guest data", ics.startsWith("BEGIN:VCALENDAR") && ics.includes("Not available") && !/E2E Guest|OTA Guest|example\.com/.test(ics));
check("Export excludes OTA-sourced bookings (no loops)", !ics.includes(plus(50).replace(/-/g, "")));

// ── roles ───────────────────────────────────────────────────────────────────
const staffCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
staffCtx.setDefaultTimeout(90000);
const st = await login(staffCtx, "staff@jayvillegrove.test");
await st.waitForURL(/\/admin\/housekeeping/);
const staffMain = await st.locator("main").innerText();
check("Staff lands on their cleaning tasks", st.url().includes("/admin/housekeeping") && /Prepare villa|Turnover clean/.test(staffMain), `${st.url()} | ${staffMain.replace(/\s+/g, " ").slice(0, 200)}`);
await st.goto(`${BASE}/admin/finance`);
check("Staff cannot open finance pages", st.url().includes("/admin/housekeeping"));
const staffCsv = await st.request.get(`${BASE}/admin/reports/export?type=payments`);
check("Staff cannot download financial CSV", staffCsv.status() === 403);
const cron = await st.request.get(`${BASE}/api/cron/sync-calendars`);
check("Scheduled sync endpoint requires its secret", cron.status() === 401);
const badFeed = await st.request.get(`${BASE}/api/calendar/not-a-real-token-1234567890.ics`);
check("Unknown export token returns 404", badFeed.status() === 404);

check("No uncaught browser errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} end-to-end checks passed`);
process.exit(failed.length ? 1 : 0);
