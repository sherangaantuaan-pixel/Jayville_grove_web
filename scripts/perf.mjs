// Browser performance probe: load metrics, JS weight, main-thread blocking and scroll jank.
// usage: BASE=http://localhost:3000 MOBILE=1 node perf.mjs
import { chromium } from "playwright";

const BASE = process.env.BASE || "http://localhost:3000";
const MOBILE = process.env.MOBILE === "1";
const pages = (process.env.PAGES || "/,/villa,/experiences,/location,/gallery,/inquiries,/questions,/book").split(",");

const browser = await chromium.launch();
const ctx = await browser.newContext(
  MOBILE ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : { viewport: { width: 1440, height: 900 } },
);
const rows = [];
for (const path of pages) {
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  if (process.env.THROTTLE === "1") {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  }
  await page.addInitScript(() => {
    window.__lt = [];
    window.__lcp = 0;
    window.__cls = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push({ s: e.startTime, d: e.duration }))).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true });
  });
  const t0 = Date.now();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 120000 });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(1500);
  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0];
    const res = performance.getEntriesByType("resource");
    const js = res.filter((r) => r.initiatorType === "script" || r.name.endsWith(".js"));
    const img = res.filter((r) => r.initiatorType === "img" || /\.(avif|webp|jpe?g|png)/.test(r.name));
    const kb = (a) => Math.round(a.reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0) / 1024);
    const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
    return { ttfb: Math.round(n.responseStart), fcp: Math.round(fcp), lcp: Math.round(window.__lcp), dcl: Math.round(n.domContentLoadedEventEnd), cls: +window.__cls.toFixed(3), jsKB: kb(js), jsN: js.length, imgKB: kb(img), imgN: img.length, totalKB: kb(res) };
  });
  const ltLoad = await page.evaluate(() => window.__lt.slice());
  // Scroll test: measure frame intervals while scrolling through the whole page.
  const scroll = await page.evaluate(async () => {
    const frames = [];
    let last = performance.now();
    let run = true;
    const tick = (t) => { frames.push(t - last); last = t; if (run) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const H = document.documentElement.scrollHeight - innerHeight;
    const steps = 60;
    for (let i = 1; i <= steps; i++) { window.scrollTo(0, (H * i) / steps); await new Promise((r) => setTimeout(r, 50)); }
    await new Promise((r) => setTimeout(r, 300));
    run = false;
    const slow = frames.filter((f) => f > 50).length;
    const worst = Math.round(Math.max(...frames));
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    return { frames: frames.length, slowFrames: slow, worstFrame: worst, fps: Math.round(1000 / avg) };
  });
  const ltAll = await page.evaluate(() => window.__lt.slice());
  const tbt = Math.round(ltLoad.reduce((s, t) => s + Math.max(0, t.d - 50), 0));
  const scrollLT = ltAll.slice(ltLoad.length);
  rows.push({ path, loadMs, ...nav, tbt, longTasks: ltLoad.length, scrollLongTasks: scrollLT.length, scrollWorstLT: Math.round(Math.max(0, ...scrollLT.map((t) => t.d))), ...scroll });
  await page.close();
}
console.table(rows);
await browser.close();
