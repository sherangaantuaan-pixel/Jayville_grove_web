// Per-image audit while scrolling at reading pace: is each photo loaded by the time it is on screen,
// and is the chosen file larger than the screen needs?
// usage: BASE=http://localhost:3100 MOBILE=1 THROTTLE=1 PAGES=/,/villa node scripts/perf-images.mjs
import { chromium } from "playwright";

const BASE = process.env.BASE || "http://localhost:3100";
const MOBILE = process.env.MOBILE === "1";
const pages = (process.env.PAGES || "/,/villa,/experiences,/location,/gallery").split(",");
const browser = await chromium.launch();
const summary = [];
for (const path of pages) {
  const ctx = await browser.newContext(
    MOBILE ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  );
  const page = await ctx.newPage();
  if (process.env.THROTTLE === "1") {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  }
  await page.addInitScript(() => {
    window.__img = new Map();
    const watch = () => {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        const rec = window.__img.get(e.target) ?? {};
        if (rec.enter == null) rec.enter = performance.now();
        window.__img.set(e.target, rec);
      }));
      document.querySelectorAll("main img").forEach((img) => {
        io.observe(img);
        const rec = window.__img.get(img) ?? {};
        const done = () => { if (rec.loaded == null) rec.loaded = performance.now(); };
        if (img.complete && img.naturalWidth) done(); else img.addEventListener("load", done, { once: true });
        window.__img.set(img, rec);
      });
    };
    document.addEventListener("DOMContentLoaded", watch);
  });
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1200);
  // Read like a person: ~one screen every 1.2 s.
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = MOBILE ? 700 : 800;
  for (let y = step; y < H + step; y += step) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(1200);
  }
  await page.waitForTimeout(3000);
  const rows = await page.evaluate(() => {
    const out = [];
    for (const [img, r] of window.__img) {
      if (r.enter == null) continue;
      const src = img.currentSrc.replace(location.origin, "");
      const res = performance.getEntriesByName(img.currentSrc)[0];
      const fileW = Number((src.match(/-(\d+)\.(avif|webp)$/) || [])[1] || 0);
      const needW = Math.round(img.getBoundingClientRect().width * devicePixelRatio);
      out.push({
        img: src.split("/").pop(),
        kb: res ? Math.round(res.transferSize / 1024) : null,
        fileW,
        needW,
        oversize: fileW && needW ? +(fileW / needW).toFixed(2) : null,
        waitOnScreenMs: Math.max(0, Math.round((r.loaded ?? performance.now()) - r.enter)),
        fetchStartBeforeVisibleMs: res ? Math.round(r.enter - res.startTime) : null,
      });
    }
    return out;
  });
  const waited = rows.filter((r) => r.waitOnScreenMs > 100);
  summary.push({
    path,
    images: rows.length,
    shownBeforeLoaded: waited.length,
    worstWaitMs: Math.max(0, ...rows.map((r) => r.waitOnScreenMs)),
    totalKB: rows.reduce((s, r) => s + (r.kb || 0), 0),
    oversized: rows.filter((r) => r.oversize > 1.6).length,
  });
  if (process.env.DETAIL === "1") console.table(rows);
  await ctx.close();
}
console.table(summary);
await browser.close();
