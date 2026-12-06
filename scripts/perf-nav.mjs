// Times real clicks: public-site navigation and every dashboard page after signing in.
// usage: BASE=http://localhost:3000 node scripts/perf-nav.mjs
import { chromium } from "playwright";

const BASE = process.env.BASE || "http://localhost:3000";
const PASSWORD = process.env.DEV_LOGIN_PASSWORD || "jayville-dev-only";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const rows = [];
const time = async (label, fn) => {
  const t = Date.now();
  await fn();
  rows.push({ step: label, ms: Date.now() - t });
};

await page.goto(BASE + "/");
for (const [name, href] of [["Villa", "/villa"], ["Experiences", "/experiences"], ["Location", "/location"], ["Gallery", "/gallery"], ["Q&A", "/questions"], ["Home", "/"]]) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.8));
  await page.waitForTimeout(300);
  await time(`click → ${name}`, async () => {
    await page.locator(`header a[href="${href}"]`).first().click();
    await page.waitForURL((u) => u.pathname === href);
    await page.locator("main h1").first().waitFor();
    await page.waitForFunction(() => window.scrollY < 5, null, { timeout: 5000 }).catch(() => rows.push({ step: "  (did not return to top)", ms: -1 }));
  });
}

await time("sign in", async () => {
  await page.goto(BASE + "/admin/login");
  await page.fill('input[name="email"]', "owner@jayvillegrove.test");
  await page.fill('input[name="password"]', PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 120000 }), page.getByRole("button", { name: "Sign in" }).click()]);
  await page.locator("main h1").first().waitFor();
});
for (const p of ["reservations", "calendar", "guests", "payments", "finance", "reports", "housekeeping", "maintenance", "inventory", "channels", "settings", "team", ""]) {
  await time(`admin /${p || "(overview)"}`, async () => {
    await page.locator(`nav a[href="/admin${p ? "/" + p : ""}"]:visible`).first().click();
    await page.waitForURL((u) => u.pathname === `/admin${p ? "/" + p : ""}`, { timeout: 120000 });
    await page.locator("main h1").first().waitFor();
  });
}
console.table(rows);
await browser.close();
