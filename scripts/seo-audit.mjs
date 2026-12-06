// On-page SEO audit of every public page. usage: BASE=http://localhost:3000 node scripts/seo-audit.mjs
import { chromium } from "playwright";
const BASE = process.env.BASE || "http://localhost:3000";
const pages = ["/", "/villa", "/experiences", "/location", "/gallery", "/inquiries", "/questions"];
const KW = [/private villa/i, /gampaha/i, /colombo/i, /airport/i, /western province/i, /sri lanka/i];
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const rows = [];
for (const path of pages) {
  await p.goto(BASE + path, { waitUntil: "load" });
  const d = await p.evaluate(() => {
    const t = document.title;
    const desc = document.querySelector('meta[name="description"]')?.content ?? "";
    const h1 = [...document.querySelectorAll("h1")].map((h) => h.textContent.trim());
    const h2 = [...document.querySelectorAll("main h2")].map((h) => h.textContent.trim());
    const main = document.querySelector("main");
    const text = (main?.innerText ?? "").replace(/\s+/g, " ");
    const first100 = text.split(" ").slice(0, 100).join(" ");
    const imgs = [...document.querySelectorAll("main img")];
    const noAlt = imgs.filter((i) => !i.hasAttribute("alt")).length;
    const emptyAltNotDecor = imgs.filter((i) => i.getAttribute("alt") === "" && !i.closest("[aria-hidden=true]") && !i.closest("button[aria-label]")).length;
    const internal = new Set([...document.querySelectorAll("main a[href^='/']")].map((a) => a.getAttribute("href").split("#")[0]));
    return { t, desc, h1, h2: h2.length, words: text.split(" ").length, first100, imgs: imgs.length, noAlt, emptyAltNotDecor, internal: internal.size, canonical: document.querySelector('link[rel=canonical]')?.href, robots: document.querySelector('meta[name=robots]')?.content ?? "", lang: document.documentElement.lang };
  });
  rows.push({ path, titleLen: d.t.length, descLen: d.desc.length, h1: d.h1.length, h2: d.h2, words: d.words, imgs: d.imgs, noAlt: d.noAlt, emptyAlt: d.emptyAltNotDecor, intLinks: d.internal, canonical: d.canonical?.replace(/https?:\/\/[^/]+/, ""), kwFirst100: KW.filter((k) => k.test(d.first100)).map((k) => k.source.replace(/\\/g, "")).join(","), robots: d.robots });
  console.log(`${path}\n  title: ${d.t}\n  desc : ${d.desc}\n  h1   : ${d.h1.join(" | ")}\n  first: ${d.first100.slice(0, 220)}…`);
}
console.table(rows);
await b.close();
