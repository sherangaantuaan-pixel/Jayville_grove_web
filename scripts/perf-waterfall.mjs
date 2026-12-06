// Cold first-visit waterfall for one page on a throttled phone. usage: BASE=… PAGE=/ node scripts/perf-waterfall.mjs
import { chromium } from "playwright";
const BASE = process.env.BASE || "http://localhost:3100";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await cdp.send("Network.enable");
await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
await page.addInitScript(() => { window.__lcp = null; new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = { t: e.startTime, url: e.url, el: e.element?.tagName }))).observe({ type: "largest-contentful-paint", buffered: true }); });
await page.goto(BASE + (process.env.PAGE || "/"), { waitUntil: "load" });
await page.waitForTimeout(2000);
const out = await page.evaluate(() => ({
  lcp: window.__lcp,
  res: performance.getEntriesByType("resource").map((r) => ({ name: r.name.replace(location.origin, "").slice(0, 70), type: r.initiatorType, start: Math.round(r.startTime), end: Math.round(r.responseEnd), kb: Math.round((r.transferSize || 0) / 1024), prio: r.renderBlockingStatus })).sort((a, b) => a.start - b.start),
}));
console.log("LCP", JSON.stringify(out.lcp));
console.table(out.res);
await browser.close();
