/**
 * End-to-end QA for Jay Ville Grove — run against a running server:
 *   npm run build && npm start            (in one terminal)
 *   npm run test:e2e                      (in another)
 * Set BASE=http://host:port to target another server.
 * Set EXPECT_WHATSAPP=<digits> when the build was made with a (test) NEXT_PUBLIC_WHATSAPP_NUMBER.
 */
import { chromium } from "playwright";

const BASE = process.env.BASE || "http://localhost:3000";
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
const page = await ctx.newPage();
const consoleErrors = [];
page.on("pageerror", (e) => consoleErrors.push(e.message));
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));

const pages = ["/", "/villa", "/experiences", "/location", "/gallery", "/inquiries", "/questions"];

async function fillValid(p) {
  await p.fill("#f-fullName", "QA Test Guest");
  await p.fill("#f-country", "United Kingdom");
  await p.fill("#f-phone", "+44 7700 900123");
  await p.fill("#f-email", "qa.guest@example.com");
}
async function freshInquiry(p) {
  await p.goto(BASE + "/inquiries");
  await p.evaluate(() => sessionStorage.clear());
  await p.reload();
}

// ── 1. Pages, titles, JSON-LD, images, logo ─────────────────────
const titles = new Set();
for (const path of pages) {
  const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
  check(`GET ${path} → 200`, res?.status() === 200, String(res?.status()));
  const title = await page.title();
  titles.add(title);
  const desc = await page.getAttribute('meta[name="description"]', "content");
  const canonical = await page.getAttribute('link[rel="canonical"]', "href");
  const h1 = await page.locator("h1").count();
  check(`${path} has title, description, canonical, one h1`, title && desc && canonical && h1 === 1, `${title} | h1=${h1}`);
  const ld = await page.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => x.textContent));
  let ldOk = ld.length > 0;
  for (const j of ld) {
    try {
      JSON.parse(j);
    } catch {
      ldOk = false;
    }
  }
  check(`${path} JSON-LD parses`, ldOk, `${ld.length} blocks`);
  const ldText = ld.join(" ");
  check(`${path} JSON-LD has no rating/review/price claims`, !/aggregateRating|"review"|priceRange|"offers"/i.test(ldText));
  // scroll to load lazy images
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 70));
    }
  });
  await page.waitForTimeout(1200);
  const broken = await page.$$eval("img", (imgs) => imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.loading !== "lazy").map((i) => i.src));
  check(`${path} no broken images`, broken.length === 0, broken.slice(0, 3).join(", "));
  const missingAlt = await page.$$eval("img", (imgs) => imgs.filter((i) => !i.hasAttribute("alt")).length);
  check(`${path} every <img> has an alt attribute`, missingAlt === 0, String(missingAlt));
  const logoOk = await page.$eval("header img", (i) => i.naturalWidth > 0);
  check(`${path} header logo renders`, logoOk);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`${path} no horizontal overflow (desktop)`, overflow <= 0, `${overflow}px`);
}
check("Unique page titles", titles.size === pages.length, `${titles.size}/${pages.length}`);

for (const path of ["/sitemap.xml", "/robots.txt", "/llms.txt", "/llms-full.txt", "/icon.png", "/og/og-home.jpg", "/img/hero/hero-pool-lawn-1920.webp"]) {
  const r = await page.request.get(BASE + path);
  check(`GET ${path} → 200`, r.status() === 200, String(r.status()));
}
const r404 = await page.request.get(BASE + "/does-not-exist");
check("Unknown route → 404 page", r404.status() === 404);

// ── 2. Internal links resolve ─────────────────────
const hrefs = new Set();
for (const path of pages) {
  await page.goto(BASE + path);
  for (const h of await page.$$eval("a[href^='/']", (as) => as.map((a) => a.getAttribute("href")))) hrefs.add(h.split("#")[0].split("?")[0] || "/");
}
for (const h of hrefs) {
  const r = await page.request.get(BASE + h);
  check(`internal link ${h}`, r.status() === 200, String(r.status()));
}

// ── 3. External links: Google profile, mailto ─────────────
await page.goto(BASE + "/");
const google = await page.$$eval("a[href*='share.google']", (as) => as.map((a) => ({ t: a.target, r: a.rel })));
check("Google profile link present & opens safely", google.length > 0 && google.every((g) => g.t === "_blank" && g.r.includes("noopener")), `${google.length} links`);
const mailto = await page.$$eval("a[href^='mailto:']", (as) => as.map((a) => a.getAttribute("href")));
check("Direct mailto links use jayvillegrove@gmail.com", mailto.length > 0 && mailto.every((m) => m.startsWith("mailto:jayvillegrove@gmail.com")));

// ── 4. Experience preselection ─────────────────────
await freshInquiry(page);
await page.goto(BASE + "/experiences");
await page.getByRole("link", { name: /Inquire About Consultation/ }).click();
await page.waitForURL(/\/inquiries/);
await page.waitForTimeout(400);
let chips = await page.$$eval('[aria-label="Selected experiences"] li', (l) => l.map((x) => x.textContent?.trim()));
check("Consultation button preselects only that experience", chips.length === 1 && /Consultation/.test(chips[0] ?? ""), chips.join(" | "));
check("?add= parameter removed from URL after preselect", !page.url().includes("add="), page.url());

await page.goto(BASE + "/experiences");
await page.getByRole("link", { name: /Inquire About Massage/ }).click();
await page.waitForURL(/\/inquiries/);
await page.waitForTimeout(300);
chips = await page.$$eval('[aria-label="Selected experiences"] li', (l) => l.map((x) => x.textContent?.trim()));
check("Massage and consultation are distinct selections (both kept)", chips.length === 2, chips.join(" | "));

// Planner → Plan Your Experiences
await freshInquiry(page);
await page.goto(BASE + "/experiences#plan");
for (const label of ["Yoga in Nature", "Traditional Village Cooking Experience", "Coconut Harvest Experience"]) {
  await page.locator("#plan label", { hasText: label }).click();
}
await page.getByRole("link", { name: /Plan Your Experiences/ }).click();
await page.waitForURL(/\/inquiries/);
await page.waitForTimeout(300);
chips = await page.$$eval('[aria-label="Selected experiences"] li', (l) => l.map((x) => x.textContent?.trim()));
check("Planner selections persist into the inquiry form", chips.length === 3, chips.join(" | "));

// Shared link ?add=
await freshInquiry(page);
await page.goto(BASE + "/inquiries?add=paddy-walk#inquiry-form");
await page.waitForTimeout(400);
chips = await page.$$eval('[aria-label="Selected experiences"] li', (l) => l.map((x) => x.textContent?.trim()));
check("Direct link ?add=paddy-walk preselects", chips.length === 1 && /Paddy/.test(chips[0] ?? ""));

// ── 5. Multi-select behaviour ─────────────────────
await freshInquiry(page);
const trigger = page.getByRole("button", { name: /Select experiences|selected/ });
await trigger.click();
check("Multi-select opens (aria-expanded)", (await trigger.getAttribute("aria-expanded")) === "true");
await page.getByRole("button", { name: "Select all" }).click();
chips = await page.$$eval('[aria-label="Selected experiences"] li', (l) => l.length);
check("Select all → 6 chips", chips === 6, String(chips));
check("Trigger summarises 'All experiences selected'", /All experiences selected/.test(await trigger.innerText()));
await page.getByRole("button", { name: "Remove Yoga in Nature" }).click();
chips = await page.$$eval('[aria-label="Selected experiences"] li', (l) => l.length);
check("Removing a chip deselects it", chips === 5, String(chips));
const yogaChecked = await page.getByRole("checkbox", { name: "Yoga in Nature" }).isChecked();
check("Removed chip unticks its checkbox", !yogaChecked);
await page.getByRole("button", { name: "Clear all" }).click();
chips = await page.$$eval('[aria-label="Selected experiences"] li', (l) => l.length);
check("Clear all → 0 chips", chips === 0);
await page.getByRole("checkbox", { name: "Ayurvedic Massage at the Villa" }).check();
await page.getByRole("checkbox", { name: "Paddy Field Walk / Village Tour" }).check();
await page.keyboard.press("Escape");
check("Escape closes the panel", (await trigger.getAttribute("aria-expanded")) === "false");
const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-controls"));
check("Focus returns to the trigger after Escape", Boolean(focused));

// ── 6. Validation ─────────────────────
await page.getByRole("button", { name: /Continue via Email/ }).click();
const errorsShown = await page.$$eval(".field-error", (e) => e.map((x) => x.textContent));
check("Empty required fields show errors", errorsShown.length === 3, errorsShown.join(" | "));
check("Focus moves to first invalid field", (await page.evaluate(() => document.activeElement?.id)) === "f-fullName");
check("Alert summarises invalid fields", await page.locator("form [role=alert]").isVisible());
check("Invalid fields marked aria-invalid", (await page.getAttribute("#f-email", "aria-invalid")) === "true");

await fillValid(page);
await page.fill("#f-email", "not-an-email");
await page.fill("#f-phone", "12");
await page.locator("#f-guests").click();
const errs2 = await page.$$eval(".field-error", (e) => e.map((x) => x.textContent));
check("Invalid email and phone rejected", errs2.some((e) => /email/i.test(e ?? "")) && errs2.some((e) => /phone/i.test(e ?? "")), errs2.join(" | "));
await fillValid(page);

const plus = (d) => {
  const t = new Date();
  t.setDate(t.getDate() + d);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};
await page.fill("#f-checkIn", plus(30));
await page.fill("#f-checkOut", plus(28));
await page.locator("#f-guests").click();
check("Check-out before check-in rejected", /later than check-in/.test((await page.textContent("#f-checkOut-error")) ?? ""));
await page.fill("#f-checkOut", plus(30));
await page.locator("#f-guests").click();
check("Same-day check-out rejected", (await page.locator("#f-checkOut-error").count()) === 1);
await page.fill("#f-checkIn", plus(-3));
await page.locator("#f-guests").click();
check("Past check-in rejected", /past/.test((await page.textContent("#f-checkIn-error")) ?? ""));
await page.fill("#f-checkIn", plus(30));
await page.fill("#f-checkOut", plus(34));
await page.fill("#f-guests", "4");
await page.locator("#f-lookingFor").click();
check("Valid dates accepted (no date errors)", (await page.locator("#f-checkIn-error, #f-checkOut-error").count()) === 0);
check("Night count shown", /4 nights/.test(await page.locator("form").innerText()));
await page.fill("#f-lookingFor", "A quiet family break.");
await page.fill("#f-additional", "Vegetarian meals please.");

// ── 7. Email handoff ─────────────────────
const emailLink = page.getByRole("link", { name: /Continue via Email/ });
const href = await emailLink.getAttribute("href");
check("Email handoff is a mailto to jayvillegrove@gmail.com", href?.startsWith("mailto:jayvillegrove@gmail.com?subject="), href?.slice(0, 60));
const decoded = decodeURIComponent(href ?? "");
check("Email subject correct", decoded.includes("subject=Jay Ville Grove — Stay & Experiences Inquiry"));
check(
  "Email body includes details, dates, guests, experiences, requests",
  ["QA Test Guest", "United Kingdom", "+44 7700 900123", "qa.guest@example.com", "Check-in:", "Guests: 4", "Ayurvedic Massage at the Villa", "Paddy Field Walk / Village Tour", "A quiet family break.", "Vegetarian meals please."].every((s) =>
    decoded.includes(s),
  ),
);
await emailLink.click().catch(() => {});
await page.waitForTimeout(300);
const emailStatus = await page.locator("[aria-live=polite]").filter({ hasText: /Send/ }).first().innerText().catch(() => "");
check("Email status is honest (asks guest to press Send, no 'sent' claim)", /press Send/i.test(emailStatus) && !/successfully|has been sent/i.test(emailStatus), emailStatus.slice(0, 90));

// Long message → clipboard fallback
await page.fill("#f-additional", "Please tell us about transport and a birthday surprise. ".repeat(30));
const longHref = await page.getByRole("link", { name: /Continue via Email/ }).getAttribute("href");
check("Long inquiry falls back to a short mailto", (longHref?.length ?? 0) < 1800 && decodeURIComponent(longHref ?? "").includes("copied to your clipboard"), `${longHref?.length} chars`);
await page.getByRole("link", { name: /Continue via Email/ }).click().catch(() => {});
await page.waitForTimeout(400);
const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
check("Full inquiry copied to clipboard for long messages", clip.includes("QA Test Guest") && clip.includes("birthday surprise"));
await page.fill("#f-additional", "Vegetarian meals please.");

// ── 8. WhatsApp (two owner-provided numbers) ─────────────────────
{
  const EXPECTED = [
    { country: "CEO / Founder", number: "61420400177" },
    { country: "Hotel Manager", number: "94777974072" },
  ];
  for (const w of EXPECTED) {
    const link = page.locator(`#inquiry-form a[href^="https://wa.me/${w.number}?text="]`);
    check(`WhatsApp button for ${w.country} (+${w.number}) present`, (await link.count()) === 1 && (await link.innerText()).toLowerCase().includes(w.country.toLowerCase()), w.country);
    const waHref = await link.getAttribute("href");
    const text = decodeURIComponent((waHref ?? "").split("?text=")[1] ?? "");
    check(`${w.country} WhatsApp message prefilled with full inquiry`, text.startsWith("Hello Jay Ville Grove,") && text.includes("Interested Experiences:") && text.includes("Thank you."));
    check(`${w.country} WhatsApp opens in new tab safely`, (await link.getAttribute("target")) === "_blank" && (await link.getAttribute("rel"))?.includes("noopener"));
  }
  const first = page.locator(`#inquiry-form a[href^="https://wa.me/${EXPECTED[0].number}?text="]`);
  const [popup] = await Promise.all([ctx.waitForEvent("page", { timeout: 5000 }).catch(() => null), first.click()]);
  if (popup) await popup.close();
  const waStatus = await page.locator("[aria-live=polite]").filter({ hasText: /WhatsApp/ }).first().innerText().catch(() => "");
  check("WhatsApp status: 'prepared … tap Send'", /prepared in WhatsApp for our CEO \/ Founder\. Please tap Send/.test(waStatus), waStatus.slice(0, 90));
  await page.fill("#f-country", "");
  await page.fill("#f-lookingFor", "");
  const t2 = decodeURIComponent(((await first.getAttribute("href")) ?? "").split("?text=")[1] ?? "");
  check("Empty optional fields are omitted from WhatsApp message", !t2.includes("Country:") && !t2.includes("What I am looking for:"));
  const footerWa = await page.$$eval("footer a[href^='https://wa.me/']", (as) => as.map((a) => a.getAttribute("href")));
  check("Footer lists both WhatsApp numbers", EXPECTED.every((w) => footerWa.some((h) => h.startsWith(`https://wa.me/${w.number}`))));
  const footerText = await page.locator("footer").innerText();
  check("Footer shows the numbers with roles", footerText.includes("+61 420 400 177") && footerText.includes("+94 77 797 4072") && /ceo \/ founder/i.test(footerText) && /hotel manager/i.test(footerText));
}

// Draft persists across navigation
await page.goto(BASE + "/gallery");
await page.goto(BASE + "/inquiries");
await page.waitForTimeout(300);
check("Form draft persists across pages", (await page.inputValue("#f-fullName")) === "QA Test Guest");

// ── 9. Gallery lightbox ─────────────────────
await page.goto(BASE + "/gallery");
const firstBtn = page.locator("ul button").first();
await firstBtn.click();
const dlg = page.locator("dialog[open]");
check("Lightbox opens", await dlg.isVisible());
const c1 = await dlg.locator("p[aria-live]").innerText();
await page.keyboard.press("ArrowRight");
const c2 = await dlg.locator("p[aria-live]").innerText();
check("ArrowRight advances", c1 !== c2, `${c1} → ${c2}`);
await page.keyboard.press("ArrowLeft");
check("ArrowLeft goes back", (await dlg.locator("p[aria-live]").innerText()) === c1);
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
check("Escape closes lightbox", (await page.locator("dialog[open]").count()) === 0);
check("Focus returns to the opened photo", await firstBtn.evaluate((b) => b === document.activeElement));
await page.getByRole("button", { name: /^Bedrooms/ }).click();
const bedCount = await page.locator("ul li button").count();
check("Category filter narrows photos", bedCount > 0 && bedCount < 38, String(bedCount));

// ── 10. Keyboard & mobile menu ─────────────────────
await page.goto(BASE + "/");
await page.keyboard.press("Tab");
check("First Tab reaches 'Skip to content'", (await page.evaluate(() => document.activeElement?.textContent)) === "Skip to content");
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const m = await mctx.newPage();
await m.goto(BASE + "/");
const menuBtn = m.getByRole("button", { name: "Open menu" });
await menuBtn.click();
check("Mobile menu opens", await m.locator("#mobile-menu").isVisible());
await m.keyboard.press("Escape");
check("Escape closes mobile menu", !(await m.locator("#mobile-menu").isVisible()));
for (const path of pages) {
  await m.goto(BASE + path);
  const ov = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`${path} no horizontal overflow (mobile 390px)`, ov <= 0, `${ov}px`);
}
await m.goto(BASE + "/inquiries");
const smallTargets = await m.$$eval("form button, form a, form input[type=checkbox]", (els) =>
  els.filter((e) => e.offsetParent !== null).filter((e) => {
    const r = e.getBoundingClientRect();
    const inlineInSentence = e.tagName === "A" && e.closest("p") !== null; // WCAG 2.5.8 inline exception
    return e.type === "checkbox" || inlineInSentence ? false : r.height < 24;
  }).length,
);
check("Form touch targets ≥ 24px tall (WCAG 2.5.8)", smallTargets === 0, String(smallTargets));
await mctx.close();

// ── 10b. Property facts (4 bedrooms, 4 bathrooms, BBQ, hopper & koththu stations) ─────
const allText = [];
for (const path of pages) {
  await page.goto(BASE + path);
  allText.push(await page.evaluate(() => document.body.innerText));
}
const joined = allText.join("\n");
check("No page mentions three bedrooms/bathrooms", !/three (air-conditioned )?(bedrooms|bathrooms)|\b3 bedrooms/i.test(joined));
await page.goto(BASE + "/");
const homeText = await page.evaluate(() => document.body.innerText);
check("Home states four bedrooms and the cooking stations", /Four bedrooms/.test(homeText) && /Koththu Station/.test(homeText) && /Hopper Station/.test(homeText) && /Barbecue/.test(homeText));
await page.goto(BASE + "/villa");
const villaText = await page.evaluate(() => document.body.innerText);
check("Villa page lists BBQ, hopper & koththu stations as amenities", /Barbecue \(BBQ\)/.test(villaText) && /Hopper station/.test(villaText) && /Koththu station/.test(villaText));
check("Villa page states four bedrooms and four bathrooms", /Four bedrooms/.test(villaText) && /Four bathrooms/.test(villaText));
const ldNodes = await page.$$eval('script[type="application/ld+json"]', (s) => s.flatMap((x) => { const j = JSON.parse(x.textContent); return j["@graph"] ?? [j]; }));
const ldRooms = ldNodes.find((j) => j["@type"] === "LodgingBusiness");
check("Structured data: numberOfRooms = 4 and food-station amenities", ldRooms?.numberOfRooms === 4 && JSON.stringify(ldRooms.amenityFeature).includes("Koththu station"));
await page.goto(BASE + "/questions");
check("Q&A answers the barbecue and station questions", /What are the hopper and koththu stations\?/.test(await page.evaluate(() => document.body.innerText)));
const llms = await (await page.request.get(BASE + "/llms.txt")).text();
check("llms.txt states 4 bedrooms / 4 bathrooms / stations / drive times", /\*\*Bedrooms:\*\* 4/.test(llms) && /\*\*Bathrooms:\*\* 4/.test(llms) && /koththu station/i.test(llms) && /about 35 minutes/.test(llms) && /about 45 minutes/.test(llms));

// ── 10b-2. Location facts ─────────────────────
await page.goto(BASE + "/location");
const locText = await page.evaluate(() => document.body.innerText);
check("Location page: 35 min airport, 45 min Colombo, 1.5 hrs south, 2.5 hrs Kandy, Kadawatha", ["35 min", "45 min", "1.5 hrs", "2.5 hrs", "Kadawatha", "Western Province"].every((t) => locText.includes(t)));
await page.goto(BASE + "/");
const homeLoc = await page.evaluate(() => document.body.innerText);
check("Home shows airport and Colombo drive times", /35 min to the airport/.test(homeLoc) && /45 min to Colombo/.test(homeLoc));
const lg = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { const j = JSON.parse(x.textContent); return j["@graph"] ?? [j]; }));
check("Structured data carries 4 drive times + map link", lg.find((n) => n["@type"] === "LodgingBusiness")?.additionalProperty?.length === 4 && lg.find((n) => n["@type"] === "LodgingBusiness")?.hasMap);
await page.goto(BASE + "/questions");
const qText = await page.evaluate(() => document.body.innerText);
check("Q&A answers airport, Colombo, south coast and Kandy questions", ["How far is Jay Ville Grove from the airport?", "How far is Jay Ville Grove from Colombo?", "How long does it take to get down south", "How far is Kandy"].every((q) => qText.includes(q)));

// ── 10c. Small phones & the mobile inquiry bar ─────────────────────
for (const width of [320, 360]) {
  const c = await browser.newContext({ viewport: { width, height: 640 }, isMobile: true, hasTouch: true });
  const pp = await c.newPage();
  for (const path of pages) {
    await pp.goto(BASE + path);
    const ov = await pp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${path} no horizontal overflow (${width}px)`, ov <= 0, `${ov}px`);
  }
  for (const path of ["/", "/experiences"]) {
    await pp.goto(BASE + path);
    const clear = await pp.evaluate(() => {
      const h = document.querySelector("header").getBoundingClientRect().bottom;
      const eyebrow = document.querySelector("[data-hero-copy] .eyebrow").getBoundingClientRect().top;
      return eyebrow >= h;
    });
    check(`${path} hero copy clears the header at ${width}px`, clear);
  }
  await c.close();
}
const bc = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const bp = await bc.newPage();
await bp.goto(BASE + "/villa");
const bar = bp.locator("a", { hasText: "Book Your Stay" }).last();
const barShown = async () => bp.evaluate(() => {
  const el = [...document.querySelectorAll("div.fixed[aria-hidden]")].find((d) => d.textContent.includes("Book Your Stay"));
  return el ? el.getAttribute("aria-hidden") === "false" : false;
});
check("Mobile bar hidden at top of page", !(await barShown()));
await bp.evaluate(() => window.scrollTo(0, window.innerHeight * 1.5));
await bp.waitForTimeout(400);
check("Mobile bar appears after scrolling", await barShown());
await bp.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await bp.waitForTimeout(500);
check("Mobile bar steps aside at the footer", !(await barShown()));
await bp.evaluate(() => window.scrollTo(0, window.innerHeight * 1.5));
await bp.waitForTimeout(400);
await bar.click();
await bp.waitForURL(/\/inquiries/);
check("Mobile bar “Book Your Stay” leads to the inquiry form", bp.url().includes("/inquiries"));
await bp.goto(BASE + "/inquiries");
await bp.evaluate(() => window.scrollTo(0, window.innerHeight * 1.5));
await bp.waitForTimeout(400);
check("Mobile bar not shown on Inquiries page", !(await barShown()));
await bc.close();

// ── 10g. Owner facts (2026-12-06), AI files, listings ──
{
  await page.goto(BASE + "/questions");
  const qa = (await page.locator("main").textContent()) ?? "";
  for (const [label, re] of [
    ["check-in 2:30 pm / check-out 12 noon", /Check-in is usually from 2:30 pm and check-out is by 12 noon/],
    ["cook on request", /We can provide a cook for your stay on request/],
    ["housekeeping as an add-on", /Housekeeping is not included in the stay by default, but we can provide it as an add-on/],
    ["Wi-Fi in every corner", /Wi-Fi reaches every corner of the villa/],
    ["en-suite bathrooms + powder room", /their own attached \(en-suite\) luxury bathroom, and there is also a separate powder room/],
    ["smart TV", /smart TV access/],
    ["kitchen appliances", /oven, microwave, air fryer and refrigerator/],
    ["plenty of parking", /plenty of private parking/],
    ["families and friends", /suits families, groups of friends/],
    ["availability by email or WhatsApp (both numbers, with roles)", /\+61 420 400 177 \(CEO \/ Founder, Australia\) or \+94 77 797 4072 \(Hotel Manager, Sri Lanka\)/],
    ["Booking.com / Airbnb booking", /You can book Jay Ville Grove on Booking\.com and Airbnb/],
  ]) check(`Q&A: ${label}`, re.test(qa));
  const llms = await (await page.request.get(BASE + "/llms.txt")).text();
  check("llms.txt: both WhatsApp numbers + email", llms.includes("+61 420 400 177") && llms.includes("+94 77 797 4072") && llms.includes("jayvillegrove@gmail.com"));
  check("llms.txt: search-intent phrases", ["private villa in Sri Lanka", "private villa in the Western Province", "private villa in Gampaha District", "private villa close to Colombo", "private villa close to Bandaranaike International Airport"].every((t) => llms.includes(t)));
  check("llms.txt: amenities and times", ["Wi-Fi in every corner", "powder room", "air fryer", "cook can be provided", "check-in from 2:30 pm"].every((t) => llms.includes(t)));
  const full = await (await page.request.get(BASE + "/llms-full.txt")).text();
  check("llms-full.txt includes every Q&A", full.includes("Can you provide a cook?") && full.includes("Does every bedroom have its own bathroom?"));
  const robots = await (await page.request.get(BASE + "/robots.txt")).text();
  check("robots.txt allows Grok, ChatGPT, Gemini and Claude crawlers", ["GrokBot", "xAI-SearchBot", "GPTBot", "OAI-SearchBot", "Google-Extended", "ClaudeBot", "Claude-SearchBot"].every((b) => robots.includes(b)));
  await page.goto(BASE + "/");
  const graph = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { const j = JSON.parse(x.textContent); return j["@graph"] ?? [j]; }));
  const lodging = graph.find((n) => n["@type"] === "LodgingBusiness");
  check("Structured data: WhatsApp contact points + check-in/out times", lodging?.contactPoint?.some((c) => c.telephone === "+61420400177") && lodging?.contactPoint?.some((c) => c.telephone === "+94777974072") && lodging?.checkinTime === "14:30" && lodging?.checkoutTime === "12:00");
  check("Structured data: Booking.com listing in sameAs", (lodging?.sameAs ?? []).some((u) => u.includes("booking.com/hotel/lk/jay-ville-grove")));
  const house = graph.find((n) => n["@type"] === "House");
  check("Structured data: 4 full bathrooms + 1 powder room", house?.numberOfFullBathrooms === 4 && house?.numberOfPartialBathrooms === 1);
  check("No review/rating markup (not allowed for self-hosted or copied reviews)", !JSON.stringify(graph).includes("AggregateRating") && !JSON.stringify(graph).includes('"Review"'));
  const revLink = await page.locator("#reviews-title").locator("xpath=ancestor::section").locator("a[href*='booking.com']").getAttribute("href").catch(() => null);
  check("Home: Booking.com book/reviews link", (revLink ?? "").includes("booking.com/hotel/lk/jay-ville-grove"));
}

// ── 10h. Platform and social links ──
{
  await page.goto(BASE + "/");
  const f = await page.$$eval("footer a", (as) => as.map((a) => a.getAttribute("href")));
  check("Footer links Airbnb listing", f.includes("https://www.airbnb.com/rooms/1812651010367352613"));
  check("Footer links Facebook page", f.includes("https://www.facebook.com/share/18dieWsopc/"));
  check("Footer links Booking.com and Google", f.some((h) => h?.includes("booking.com/hotel/lk/jay-ville-grove")) && f.includes("https://share.google/JT9Tu2EGRYoamozfv"));
  const rev = await page.locator("#reviews-title").locator("xpath=ancestor::section").locator("a").evaluateAll((as) => as.map((a) => a.textContent.trim()));
  check("Reviews section: book/reviews on Booking.com and Airbnb, reviews on Google", rev.some((t) => t.includes("Book or read reviews on Booking.com")) && rev.some((t) => t.includes("Book or read reviews on Airbnb")) && rev.some((t) => t.includes("reviews on Google")), rev.join(" | "));
  const graph = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { const j = JSON.parse(x.textContent); return j["@graph"] ?? [j]; }));
  const same = graph.find((n) => n["@type"] === "LodgingBusiness")?.sameAs ?? [];
  check("Structured data sameAs: Google, Booking.com, Airbnb, Facebook", ["share.google", "booking.com", "airbnb.com/rooms/1812651010367352613", "facebook.com"].every((k) => same.some((u) => u.includes(k))));
  const llms = await (await page.request.get(BASE + "/llms.txt")).text();
  check("llms.txt lists Airbnb and Facebook", llms.includes("airbnb.com/rooms/1812651010367352613") && llms.includes("facebook.com/share/18dieWsopc"));
}

// ── 10i. Link-preview (share) card: WhatsApp, Facebook, LinkedIn, X ──
{
  await page.goto(BASE + "/");
  const og = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')].map((m) => [m.getAttribute("property") || m.getAttribute("name"), m.getAttribute("content")])));
  check("Share image is the villa + pool photo (og-home.jpg, 1200×630)", og["og:image"]?.endsWith("/og/og-home.jpg") && og["og:image:width"] === "1200" && og["og:image:height"] === "630");
  check("Share title does not repeat the name", og["og:title"] === "Jay Ville Grove — Private Villa near Colombo & Airport, Sri Lanka");
  check("Share description: key facts + how to book, ≤ 160 chars", /Gampaha/.test(og["og:description"] ?? "") && /WhatsApp or email/.test(og["og:description"] ?? "") && (og["og:description"] ?? "").length <= 160, String((og["og:description"] ?? "").length));
  check("Share image alt describes the villa and pool", /villa and its private pool/.test(og["og:image:alt"] ?? ""));
  check("X/Twitter large card with the same image", og["twitter:card"] === "summary_large_image" && og["twitter:image"]?.endsWith("/og/og-home.jpg"));
  const img = await page.request.get(BASE + "/og/og-home.jpg");
  const bytes = (await img.body()).length;
  check("Share image loads and is under 300 KB (WhatsApp limit)", img.status() === 200 && bytes < 300 * 1024, `${Math.round(bytes / 1024)} KB`);
}

// ── 10f. Every animated photo and text block is actually revealed once scrolled to ──
for (const [label, opts] of [["desktop", { viewport: { width: 1440, height: 900 } }], ["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  const rc = await browser.newContext(opts);
  const rp = await rc.newPage();
  for (const path of pages) {
    await rp.goto(BASE + path, { waitUntil: "load" });
    await rp.waitForTimeout(600);
    const H = await rp.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 400) { await rp.evaluate((v) => window.scrollTo(0, v), y); await rp.waitForTimeout(120); }
    await rp.waitForTimeout(2200);
    const stuck = await rp.evaluate(() =>
      [...document.querySelectorAll("[data-reveal], [data-reveal-mask]")]
        .filter((el) => el.getBoundingClientRect().height > 0 && (getComputedStyle(el).opacity === "0" || (getComputedStyle(el).clipPath || "none") !== "none"))
        .map((el) => (el.querySelector("img")?.currentSrc.split("/").pop() || el.textContent.trim().slice(0, 30))),
    );
    check(`${path} (${label}): nothing is left hidden after scrolling`, stuck.length === 0, stuck.slice(0, 4).join(" | "));
  }
  await rc.close();
}

// ── 10e. Landing page: booking system hidden, every "Book Your Stay" opens the inquiry form ──
{
  await page.goto(BASE + "/");
  const bookLinks = await page.$$eval("a", (as) => as.filter((a) => /book your stay/i.test(a.textContent || "")).map((a) => a.getAttribute("href")));
  check("Every “Book Your Stay” button opens the inquiry form", bookLinks.length >= 2 && bookLinks.every((h) => h === "/inquiries#inquiry-form"), bookLinks.join(" | "));
  const noBookLinks = await page.$$eval("a[href^='/book'], a[href^='/admin']", (as) => as.length);
  check("No links to the booking system or dashboard", noBookLinks === 0);
  const r = await page.request.get(BASE + "/book", { maxRedirects: 0 });
  check("/book redirects to the inquiry form", [307, 308].includes(r.status()) && (r.headers()["location"] || "").includes("/inquiries"));
  for (const u of ["/admin", "/admin/login", "/api/cron/sync-calendars", "/api/calendar/abcdefghijklmnopqrstuvwxyz.ics"]) {
    const x = await page.request.get(BASE + u, { maxRedirects: 0 });
    check(`${u} is not reachable (404)`, x.status() === 404, String(x.status()));
  }
  await page.goto(BASE + "/inquiries");
  check("Inquiries page goes straight to the form (no booking chooser)", (await page.locator("text=Request to book").count()) === 0 && (await page.locator("#inquiry-form").count()) === 1);
}

// ── 10d. SEO & AI-search ─────────────────────
{
  const seen = new Set();
  for (const path of pages) {
    await page.goto(BASE + path);
    const m = await page.evaluate(() => ({
      title: document.title,
      desc: document.querySelector('meta[name="description"]')?.content ?? "",
      canonical: document.querySelector('link[rel="canonical"]')?.href ?? "",
      ogImage: document.querySelector('meta[property="og:image"]')?.content ?? "",
      ogTitle: document.querySelector('meta[property="og:title"]')?.content ?? "",
      robots: document.querySelector('meta[name="robots"]')?.content ?? "",
      lang: document.documentElement.lang,
      h1: [...document.querySelectorAll("h1")].map((h) => h.textContent.trim()),
      headingOrderOk: (() => {
        let prev = 1;
        for (const h of document.querySelectorAll("main h1, main h2, main h3, main h4")) {
          const lvl = Number(h.tagName[1]);
          if (lvl > prev + 1) return false;
          prev = lvl;
        }
        return true;
      })(),
      graph: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { const j = JSON.parse(x.textContent); return j["@graph"] ?? [j]; }),
    }));
    check(`${path} title ≤ 65 chars`, m.title.length <= 65, `${m.title.length}: ${m.title}`);
    check(`${path} description 110–165 chars`, m.desc.length >= 110 && m.desc.length <= 165, String(m.desc.length));
    check(`${path} canonical is absolute and self-referencing`, /^https?:\/\//.test(m.canonical) && new URL(m.canonical).pathname === path);
    check(`${path} Open Graph title + image`, m.ogTitle && m.ogImage);
    check(`${path} robots allows index + large image previews`, /index/.test(m.robots) && !/noindex/.test(m.robots) && /max-image-preview:large/.test(m.robots), m.robots);
    check(`${path} html lang set`, m.lang === "en");
    check(`${path} heading levels never skip`, m.headingOrderOk);
    const pageNode = m.graph.find((n) => n["@id"]?.endsWith("#webpage"));
    check(`${path} WebPage node with dateModified, linked to site entity`, pageNode?.dateModified && pageNode?.isPartOf?.["@id"] && pageNode?.about?.["@id"]);
    check(`${path} site graph has WebSite, LodgingBusiness and House`, ["WebSite", "LodgingBusiness", "House"].every((t) => m.graph.some((n) => n["@type"] === t)));
    seen.add(m.desc);
  }
  check("Meta descriptions are unique", seen.size === pages.length);
  await page.goto(BASE + "/");
  const g = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { const j = JSON.parse(x.textContent); return j["@graph"] ?? [j]; }));
  const house = g.find((n) => n["@type"] === "House");
  check("House: 4 bedrooms / 4 attached bathrooms + powder room", house?.numberOfBedrooms === 4 && house?.numberOfFullBathrooms === 4 && house?.numberOfBathroomsTotal === 5);
  const lodging = g.find((n) => n["@type"] === "LodgingBusiness");
  check("Location linked to Wikipedia entities (town → district → province → country)", JSON.stringify(lodging?.containedInPlace).includes("wikipedia.org/wiki/Gampaha_District"));
  check("Experiences offered without prices", lodging?.hasOfferCatalog?.itemListElement?.length === 6 && !JSON.stringify(lodging.hasOfferCatalog).includes('"price"'));
  await page.goto(BASE + "/questions");
  const qg = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { const j = JSON.parse(x.textContent); return j["@graph"] ?? [j]; }));
  const faqNode = qg.find((n) => Array.isArray(n["@type"]) && n["@type"].includes("FAQPage"));
  const visibleQs = await page.$$eval("details summary span:first-child", (e) => e.length);
  check("FAQPage mainEntity matches every visible question", faqNode?.mainEntity?.length === visibleQs && visibleQs >= 25, `${faqNode?.mainEntity?.length} vs ${visibleQs}`);
  await page.goto(BASE + "/experiences");
  const eg = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { const j = JSON.parse(x.textContent); return j["@graph"] ?? [j]; }));
  check("Experiences ItemList (5 services)", eg.find((n) => n["@type"] === "ItemList")?.itemListElement?.length === 5);

  const robots = await (await page.request.get(BASE + "/robots.txt")).text();
  check("robots.txt allows AI search crawlers", ["GPTBot", "OAI-SearchBot", "PerplexityBot", "ClaudeBot", "Google-Extended", "Bingbot"].every((b) => robots.includes(b)) && !/Disallow: \/\s*$/m.test(robots));
  const sm = await (await page.request.get(BASE + "/sitemap.xml")).text();
  check(`Sitemap lists ${pages.length} pages with image entries`, (sm.match(/<loc>/g) || []).length === pages.length && !sm.includes("/book</loc>") && (sm.match(/<image:loc>/g) || []).length >= 40);
  const llms = await (await page.request.get(BASE + "/llms.txt")).text();
  check("llms.txt follows llmstxt.org shape (H1, summary, sections, links)", /^# Jay Ville Grove/.test(llms) && /\n> /.test(llms) && /## Pages/.test(llms) && /\]\(https?:/.test(llms));
  const full = await (await page.request.get(BASE + "/llms-full.txt")).text();
  check("llms-full.txt contains experiences and all Q&A", /Coconut Harvest/.test(full) && /What does “koththu” mean\?/.test(full) && full.length > 8000, `${full.length} chars`);
  check("Web manifest served", (await page.request.get(BASE + "/manifest.webmanifest")).status() === 200);
  const villaImg = await page.request.get(BASE + "/img/villa/pool-lawn-palms-1920.webp");
  const aiImg = await page.request.get(BASE + "/img/experiences/yoga-garden-1920.webp");
  const vb = (await villaImg.body()).toString("latin1");
  const ab = (await aiImg.body()).toString("latin1");
  check("Villa photo carries credit/copyright XMP (digitalCapture)", vb.includes("digitalCapture") && vb.includes("© Jay Ville Grove"));
  check("AI illustration carries IPTC trainedAlgorithmicMedia XMP", ab.includes("trainedAlgorithmicMedia"));
  check("No GPS/EXIF location in villa photo", !vb.includes("GPSLatitude"));
}

// ── 11. Motion & video ─────────────────────
await page.goto(BASE + "/");
await page.waitForTimeout(1500);
const heroImg = await page.evaluate(() => {
  const img = document.querySelector("[data-hero-media] img");
  return img ? { src: img.currentSrc, w: img.naturalWidth } : null;
});
check("Hero uses the sharp still photograph (no video)", (await page.locator("video").count()) === 0 && /hero-pool-lawn-\d+\.(avif|webp)$/.test(heroImg?.src ?? "") && heroImg.w >= 1080, JSON.stringify(heroImg));
check("motion-ok class applied when motion allowed", await page.evaluate(() => document.documentElement.classList.contains("motion-ok")));

const rctx = await browser.newContext({ reducedMotion: "reduce" });
const rp = await rctx.newPage();
await rp.goto(BASE + "/");
await rp.waitForTimeout(1200);
check("Reduced motion: no video element", (await rp.locator("video").count()) === 0);
check("Reduced motion: no hidden reveal states", !(await rp.evaluate(() => document.documentElement.classList.contains("motion-ok"))));
const hiddenCount = await rp.$$eval("[data-reveal]", (els) => els.filter((e) => getComputedStyle(e).opacity === "0").length);
check("Reduced motion: all content visible", hiddenCount === 0, String(hiddenCount));
await rctx.close();

// Content becomes visible after scrolling with motion on
await page.goto(BASE + "/villa");
await page.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 400) {
    window.scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 120));
  }
});
await page.waitForTimeout(1800);
const stillHidden = await page.$$eval("[data-reveal]", (els) => els.filter((e) => getComputedStyle(e).opacity === "0").length);
check("Motion: all reveal elements visible after scrolling", stillHidden === 0, String(stillHidden));

// ── 12. Performance guards ─────────────────────
{
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const pp = await c.newPage();
  const imgReqs = [];
  pp.on("requestfinished", async (r) => { if (r.url().includes("/img/")) { const t = r.timing(); imgReqs.push({ url: r.url(), ms: t.responseEnd }); } });
  await pp.goto(BASE + "/experiences", { waitUntil: "networkidle" });
  check("No on-demand image conversion (no /_next/image requests)", !imgReqs.some((r) => r.url.includes("/_next/image")) && (await pp.evaluate(() => [...document.images].every((i) => !i.currentSrc.includes("/_next/image")))));
  check("Modern browsers receive AVIF", (await pp.evaluate(() => [...document.images].filter((i) => i.currentSrc).every((i) => i.currentSrc.endsWith(".avif")))));
  check("Experiences page only loads its own images (no cross-page preloads)", !imgReqs.some((r) => /hero-pool-lawn|exterior-villa-pool-terrace/.test(r.url)), imgReqs.filter((r) => /hero-pool-lawn|exterior-villa/.test(r.url)).map((r) => r.url).join(","));
  const slow = imgReqs.filter((r) => r.ms > 500);
  check("Every image response < 500 ms (static files)", slow.length === 0, slow.map((r) => `${Math.round(r.ms)}ms ${r.url.split("/img/")[1]}`).join(", "));
  const cc = (await pp.request.get(BASE + "/img/hero/hero-pool-lawn-1920.avif")).headers()["cache-control"];
  check("Images served with long-lived cache headers", /max-age=2592000/.test(cc ?? ""), cc);
  await c.close();

  // Failsafe: content never stays hidden if scripts never run (JS disabled but motion allowed).
  const nj = await browser.newContext({ javaScriptEnabled: false });
  const np = await nj.newPage();
  await np.goto(BASE + "/experiences");
  const hiddenNoJs = await np.$$eval("[data-reveal]", (els) => els.filter((e) => getComputedStyle(e).opacity === "0").length);
  check("Without JavaScript, all content is visible", hiddenNoJs === 0, String(hiddenNoJs));
  await nj.close();
}

check("No uncaught page errors", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
