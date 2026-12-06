# QA Report — Jay Ville Grove website

## Update — 23 November 2026: booking & management platform

| Check | Result |
|---|---|
| TypeScript, ESLint | ✅ clean |
| Unit and integration tests (`npm test`; real Postgres via PGlite with RLS active) | ✅ **42 / 42** |
| Booking and admin end-to-end in a phone-sized browser (`npm run test:booking`, dev server) | ✅ **34 / 34** |
| Public site end-to-end (`npm run test:e2e`, production server); now includes `/book` and the "Book Your Stay" mobile bar | ✅ **270 / 270** |
| Production build | ✅ public pages static; `/book`, `/admin/*`, `/api/*` server-rendered |
| Browser bundles scanned for secrets and server-only data | ✅ none |

The full scenario-by-scenario verification is in [PLATFORM.md §C](PLATFORM.md#c-verification-report).

---

**Date:** 22 November 2026 · **Build:** Next.js 16.4.6 production build (`next build` + `next start`) · **Browser:** Chromium (Playwright 1.65) and Google Chrome (Lighthouse 12.8)

## Summary

| Check | Result |
|---|---|
| ESLint (`eslint-config-next` core-web-vitals + TypeScript) | ✅ 0 errors, 0 warnings |
| TypeScript (`tsc --noEmit`, strict) | ✅ passes |
| Production build | ✅ all 13 routes pre-rendered as static |
| Automated end-to-end suite (`scripts/qa.mjs`), WhatsApp **not** configured | ✅ **149 / 149** (after the 4-bedroom / BBQ & stations update and the mobile pass) |
| Same suite with a labelled non-production WhatsApp number (`+1 201-555-0123`, a 555-01XX fictional number; build-time only and not stored in config) | ✅ **123 / 123** |
| Test number removed from the final build | ✅ verified (0 occurrences in `.next`) |

## Lighthouse (mobile preset, local production server)

Measured on this machine against `localhost`. Scores on a real CDN such as Vercel will differ, and Lighthouse varies by a few points between runs.

| Page | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| Home | 92 | 100 | 100 | 100 | 0.9 s | 3.4 s | 30 ms | 0 |
| The Villa | 92 | 100 | 100 | 100 | 0.9 s | 3.4 s | 20 ms | 0 |
| Experiences | 92 | 100 | 100 | 100 | 0.9 s | 3.3 s | 20 ms | 0 |
| Gallery | 88 | 100 | 100 | 100 | 0.9 s | 3.9 s | 20 ms | 0 |
| Inquiries | 94 | 100 | 100 | 100 | 0.9 s | 3.1 s | 20 ms | 0 |
| Q&A | 95 | 100 | 100 | 100 | 0.9 s | 2.9 s | 30 ms | 0 |

The first run scored 64–68 on Home and Villa, with 740–900 ms of blocking time. Fixes: the film now loads only after the page has loaded and is near the viewport, GSAP is loaded on demand, favicons shrank from 135 KB to 12 KB, and the first gallery images load with priority. The gallery has measured between 88 and 95 across runs.

## Update — Speed overhaul (end-to-end re-check)

**Root causes found by measurement**
1. Images were converted to AVIF **on demand** the first time each size was requested. On a cold cache (every rebuild or new deploy) that took **0.6–1.5 s per large image and up to 3 s each on the gallery**, and it was worse on high-density (Retina) screens, which request 2400 px versions.
2. Reveal animations hid content until the GSAP library downloaded, so on slow connections pages such as Experiences looked empty for a while.
3. Next.js prefetches linked pages, and an image preload hint was replayed for every prefetched page, so each page also downloaded **other pages’ hero images** (about 1 MB of waste).
4. On phones, the landscape hero was stretched to fill a tall screen, so it looked soft.
5. Next 16 no longer maps `priority` to fetch hints, so the hero lacked `fetchpriority="high"`.

**Fixes**
- All images are pre-generated at build time as AVIF + WebP in 9 widths and served through `<picture>` (`src/components/Img.tsx`), with 30-day cache headers. There is no runtime conversion.
- Reveals now use IntersectionObserver + CSS. GSAP is loaded only when the browser is idle, and only for decorative parallax. A CSS failsafe shows all content after 2.5 s if scripts never run, and content is visible with JavaScript disabled (tested).
- The cross-page preload was removed. Priority images use `loading="eager"` and `fetchpriority="high"` in the HTML.
- Phone heroes use art-directed 3:5 portrait crops, capped at about 2× density (sharp; 70–120 KB).
- Only the headline font is preloaded.

**Results (production build, local)**

| Page | Perf (real 4G throttling) | Perf (Lighthouse estimate) | A11y | Best Pr. | SEO | LCP (real) | CLS |
|---|---|---|---|---|---|---|---|
| Home | 98 | 89 | 100 | 100 | 100 | 2.2 s | 0 |
| The Villa | 97 | 88 | 100 | 100 | 100 | 2.5 s | 0.001 |
| Experiences | 99 | 91 | 100 | 100 | 100 | 1.9 s | 0.011 |
| Location | 99 | 93 | 100 | 100 | 100 | 1.7 s | 0.003 |
| Gallery | 99 | 86 | 100 | 100 | 100 | 1.7 s | 0.002 |
| Inquiries | 100 | 94 | 100 | 100 | 100 | 1.5 s | 0 |
| Q&A | 96 | 95 | 100 | 100 | 100 | 1.6 s | 0 |

“Real” means Lighthouse with actual devtools throttling (4× CPU slowdown, slow 4G). “Estimate” is Lighthouse’s default simulated mode, which models image paint conservatively. Server time per image on a cold cache dropped from 600–3,000 ms to about 5–30 ms.

- **QA suite: 248 / 248.** New performance guards cover: no `/_next/image` requests, AVIF delivered, no cross-page image downloads, every image under 500 ms, cache headers present, and content visible without JavaScript.
- **Throttled phone walk-through of Experiences:** content visible within about 1 s, and all images in view loaded at every scroll step.
- **Note:** “Website slow” can also come from running `npm run dev`. Development mode compiles pages on first visit and is not representative. Always judge speed with `npm run build && npm start`, or on the deployed site.

## Update — SEO & AI search, Location page, static hero

- **QA suite: 242 / 242.** New checks cover:
  - every page's title length, description length, canonical URL, Open Graph image, robots directives (large image previews), `lang` and heading order;
  - the linked entity graph (WebSite → LodgingBusiness → House: 4 bedrooms, 4 bathrooms), Wikipedia-linked location, four drive times, map link, and experiences without prices;
  - the FAQPage matching every visible question;
  - AI crawlers allowed in robots.txt, the image sitemap (7 pages), llms.txt / llms-full.txt and the manifest;
  - XMP metadata (camera capture vs. AI-generated) and no GPS data in images;
  - the Location page and Q&A drive times;
  - the hero being a sharp still photo with no video.
- **Lighthouse (mobile, local):**

| Page | Perf | A11y | Best Pr. | SEO | LCP |
|---|---|---|---|---|---|
| Home | 89–91 | 100 | 100 | 100 | 3.5–3.8 s |
| The Villa | 91 | 100 | 100 | 100 | 3.5 s |
| Experiences | 92 | 100 | 100 | 100 | 3.3 s |
| Location | 94 | 100 | 100 | 100 | 3.1 s |
| Gallery | 90 | 100 | 100 | 100 | 3.6 s |
| Inquiries | 95 | 100 | 100 | 100 | 3.0 s |
| Q&A | 95 | 100 | 100 | 100 | 2.9 s |

- **Not verifiable from here:** real Google rankings and AI-assistant citations. These need the live domain, Search Console and the off-site steps in `docs/SEO-AI-SEARCH.md`.

## Update — 4 bedrooms / 4 bathrooms, outdoor dining, mobile pass

- **Content:** bedroom and bathroom counts now come from one place in the config. The suite checks that no page says “three bedrooms/bathrooms” and that Home and Villa state four. Amenities include the BBQ, hopper station and koththu station, structured data has `numberOfRooms: 4` plus those amenities, the Q&A answers the barbecue and station questions, and llms.txt is updated.
- **Mobile:**
  - Pages were reviewed at 390, 360 and 320 px, with no horizontal overflow on any page at 320, 360, 390 or 1280 px (tested).
  - Heroes now grow with their content, so the headline never slides under the header on small phones (tested at 320 and 360 px).
  - Villa chapters show the heading before the photos on phones.
  - Footer links have 44 px touch targets.
  - The gallery uses a two-column grid on phones.
  - Button lettering is tighter on phones.
  - Containers respect iPhone safe areas.
- **Mobile inquiry bar:** a slim “Plan Your Stay” and email bar on phones. Tested: hidden at the top of the page, appears after scrolling, steps aside at the footer, leads to the form, and is absent on the Inquiries page.

## What the automated suite verifies

**Pages:** every page returns 200 and has a unique title, meta description, canonical URL and exactly one `<h1>`. JSON-LD parses and contains no ratings, reviews or prices. There are no broken images, every `<img>` has an `alt`, and the header logo renders. There is no horizontal overflow at 1280 px or 390 px. Sitemap, robots, llms.txt, icon, OG image and video all return 200, and unknown routes return 404. Every internal link resolves.

**Links:** Google Profile links open in a new tab with `noopener`. All mailto links go to `jayvillegrove@gmail.com`.

**Experience preselection:**
- “Inquire About Consultation” preselects only that option, and the `?add=` parameter is then cleaned from the URL.
- Massage and consultation are distinct selections.
- Planner selections (three experiences) carry into the form.
- Shared `?add=paddy-walk` links preselect the walk.

**Multi-select:** opens with `aria-expanded`. Select all gives 6 chips, removing a chip unticks its box, and Clear all gives 0. Escape closes the panel and returns focus to the trigger.

**Validation:**
- Empty required fields show three errors, move focus to the first invalid field and show a summary alert; `aria-invalid` is set.
- Invalid email and phone numbers are rejected.
- Check-out before check-in, same-day check-out and past check-in are all rejected; valid dates are accepted and the night count is shown.

**Email handoff:** mailto to `jayvillegrove@gmail.com` with the correct subject. The body includes every entered field and the selected experiences. The status message asks the guest to press Send and never claims the email was sent. Long inquiries fall back to a short mailto, and the full text is copied to the clipboard (verified by reading the clipboard).

**WhatsApp, unconfigured:** no `wa.me` link exists anywhere, the button is `aria-disabled` and an explanation is shown.

**WhatsApp, test number:** the link is `https://wa.me/12015550123?text=…`, the message starts “Hello Jay Ville Grove,” and includes the experiences and closing. It opens a new tab with `noopener`, the status reads *“Your inquiry has been prepared in WhatsApp. Please tap Send to complete it.”*, and empty optional fields are omitted.

**Persistence:** the form draft survives navigating to other pages.

**Gallery:** the lightbox opens; arrow keys go forwards and back; Escape closes it and returns focus to the photo that was opened; category filters work.

**Keyboard and mobile:** the first Tab reaches “Skip to content”. The mobile menu opens and closes with Escape. Standalone form touch targets are at least 24 px (WCAG 2.5.8); inline links in sentences are exempt.

**Motion and video:**
- The hero film loads, is muted, loops, plays inline and has a pause button.
- With reduced motion there is no video element, no hidden reveal states, and all content is visible.
- With motion, every reveal element is visible after scrolling.
- No uncaught page errors on any page.

## Manual and visual checks

- Full-page screenshots of all six pages at 1440 px and 390 px were reviewed. Issues found and fixed:
  - the overlapping intro image wasn't positioned;
  - the kitchen crop was weak;
  - eyebrow labels lacked contrast over bright photos;
  - old-style numerals looked undersized;
  - the mobile carousel had no edge padding;
  - the villa hero showed too much paving;
  - the dropdown overlaid the chips;
  - the “Plan Your Experiences” button wrapped.
- The motion-enabled hero was checked in a browser: the film plays (4.4 s in, opacity 1) and the inset frame opens to full-bleed on scroll.
- The Higgsfield films were checked frame by frame against the source photographs. Pool, paving, lamp posts, pillar and rain chain are preserved, and nothing fictional is added.
- All AI experience images were reviewed for cultural plausibility and realism.

## Not verified, or limited

| Item | Status |
|---|---|
| Opening the real WhatsApp app / email client | Not possible in headless testing. Link formats and behaviour were verified; the apps themselves were not launched |
| Safari / iOS and Firefox | Not tested. Only Chromium-based browsers were available. All features used (`<dialog>`, `wa.me`, `mailto:`, CSS clip-path) have broad support, but a check on a real iPhone is recommended |
| Real devices | Mobile was emulated at 390 px; no physical phones were tested |
| Google Business Profile contents | The link resolves to a Google entity search for “Jay Ville Grove”, but Google’s bot check blocked reading the listing. Owner to confirm |
| Production Lighthouse | Only measured locally. Re-run after deploying to Vercel |
| Screen reader | Semantics were checked automatically (labels, roles, live regions, focus management). No manual VoiceOver/NVDA pass was done |

## Running QA again

```bash
npm run build && npm start        # terminal 1
npm run test:e2e                  # terminal 2  (BASE=http://localhost:3000)
# With a WhatsApp number configured at build time:
EXPECT_WHATSAPP=<digits> npm run test:e2e
```
