# Jay Ville Grove — Website

The official website for **Jay Ville Grove · Nature, Heritage & Luxury Living**: a private four-bedroom luxury villa with a pool in Gampaha District, Western Province, Sri Lanka, about 35 minutes from Bandaranaike International Airport and 45 minutes from Colombo.

**What the site does:** presents the villa, its experiences and location, and turns visitors into inquiries. Every "Book Your Stay" button opens an inquiry form that hands the guest's message to **WhatsApp** (CEO / Founder or Hotel Manager) or **email**, ready to send. Guests can also book or read reviews on Booking.com, Airbnb and Google.

## At a glance

| | |
|---|---|
| **Stack** | Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · GSAP (decorative only) |
| **Pages** | Home, The Villa, Experiences, Location, Gallery, Inquiries, Q&A (all pre-rendered static HTML) |
| **Business details** | One file: [`src/config/site.ts`](src/config/site.ts): WhatsApp numbers, email, check-in times, amenities, links |
| **Q&A text** | [`src/data/faq.ts`](src/data/faq.ts) |
| **Guest reviews** | [`src/data/reviews.ts`](src/data/reviews.ts) (real reviews only, word for word) |
| **Search & AI files** | `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/llms-full.txt`, plus schema.org structured data, all generated from the config |
| **Hosting** | Vercel (no environment variables required for the landing page) |
| **Quality checks** | `npm run test:e2e`: 300+ automated checks (pages, SEO, accessibility, mobile, inquiry flow) |

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # production build (use this to judge speed)
```

## Folder guide

```
src/config/site.ts      ← business details (edit this first)
src/app/(site)/         ← the public pages
src/components/         ← header, footer, inquiry form, gallery, reviews…
src/data/               ← Q&A, experiences, photo list, reviews
public/img/             ← optimised photos (AVIF + WebP)
docs/                   ← owner guide, go-live checklist, QA report, SEO notes
```

> **Launch mode: landing page.** A full online **booking system** (`/book`) and private **management dashboard** (`/admin`, Supabase Postgres + Auth) are built into this codebase but **switched off**: `/book` redirects to the inquiry form, and `/admin` and the calendar endpoints return 404. To switch them on later, set `NEXT_PUBLIC_BOOKING_SYSTEM=on` with the variables in [docs/GO-LIVE.md](docs/GO-LIVE.md) and redeploy (see `src/config/features.ts`).

| Read next | For |
|---|---|
| [docs/OWNER-GUIDE.md](docs/OWNER-GUIDE.md) | Using the dashboard day to day; connecting Airbnb and Booking.com calendars |
| [docs/GO-LIVE.md](docs/GO-LIVE.md) | Credentials checklist and deployment steps |
| [docs/PLATFORM.md](docs/PLATFORM.md) | Architecture, feature list, verification report, future (SaaS) options |
| [docs/OWNER-CONFIRMATION.md](docs/OWNER-CONFIRMATION.md) | Facts and settings still needed from the owner |

| Page | Route |
|---|---|
| Home | `/` |
| The Villa | `/villa` |
| Experiences | `/experiences` |
| Location | `/location` |
| Gallery | `/gallery` |
| Inquiries | `/inquiries` |
| Questions & Answers | `/questions` |
| Book Your Stay (availability, estimate, request) | `/book` |
| Guest request status (private link) | `/book/request/<reference>` |
| Management dashboard (sign-in required) | `/admin` |

---

## 1. Updating business details (no coding required)

Almost everything you will want to change lives in **one file: `src/config/site.ts`**. Open it in any text editor; each setting has a comment explaining it. Anything left as `null` stays hidden, or is replaced with an honest “please ask us” line. The site never guesses.

| What | Where |
|---|---|
| **WhatsApp numbers** | `site.contact.whatsapp` (see §2) |
| Booking.com / Airbnb links | `site.listings` |
| Guest reviews | `src/data/reviews.ts` |
| Business email | `NEXT_PUBLIC_CONTACT_EMAIL` (defaults to `jayvillegrove@gmail.com`) |
| Google Business Profile URL | `NEXT_PUBLIC_GOOGLE_PROFILE_URL` (defaults to the supplied share link) |
| Public website address | `NEXT_PUBLIC_SITE_URL`, e.g. `https://www.your-domain.com` |
| **Number of bedrooms / bathrooms** | `BEDROOMS` / `BATHROOMS` at the top of `src/config/site.ts` (all copy, Q&A and structured data follow) |
| BBQ, hopper & koththu stations: descriptions, and how guests use them | `site.foodStations` (`arrangement` appears on the site once filled in) |
| **Drive times** (airport, Colombo, south coast, Kandy) and the Kadawatha expressway note | `site.travel` (shown on Location, Home, Villa, Q&A, structured data and llms.txt) |
| Sourced area facts (Gampaha, district, botanical garden…) | `site.area` |
| “Last updated” date shown on pages and in structured data | `site.seo.contentUpdated` |
| Google Search Console / Bing verification codes | `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_BING_SITE_VERIFICATION` |
| Location (area, region, street address, map coordinates, arrival notes) | `site.location` |
| Check-in / check-out times | `site.stay.checkIn`, `site.stay.checkOut` |
| Guest capacity | `site.stay.maxGuests` |
| Confirmed amenities | `site.amenities` (add or remove lines) |
| Turn an experience on/off, or change its note | `site.experiences` (`available: false` hides it from the site **and** the form) |
| Coconut harvest timing wording | `site.experiences["coconut-harvest"].approximateCycle` |
| Booking, cancellation, deposit, housekeeping, airport transfers, children, pets, smoking | `site.policies` (these feed the Q&A page automatically) |
| Social media links | `site.social` (shown in the footer once filled in) |
| Hero film | `site.heroVideo` (set to `null` to use the photograph only) |

Longer copy lives here:
- Experience descriptions: `src/data/experiences.ts`
- Questions & Answers: `src/data/faq.ts`
- Photo alt text, categories and focal points: `src/data/photo-manifest.json`

## 2. WhatsApp numbers

The villa's two WhatsApp numbers (Australia **+61 420 400 177** and Sri Lanka **+94 77 797 4072**) are set in `site.contact.whatsapp` in `src/config/site.ts`. Each entry has a `country` label, a `display` form and the international `number` without "+" or leading zeros. To change, add or remove a number, edit that list and redeploy. Every WhatsApp button on the site updates: the inquiry form, the footer, the Inquiries page, the closing "Book Your Stay" band, the Q&A, structured data and llms.txt.

Booking platform links are in `site.listings` (`bookingCom`, `airbnb`). Guest reviews go in `src/data/reviews.ts`: real reviews only, copied word for word, with instructions at the top of that file.

### How the inquiry handoff works
- The guest fills in the form. Name, contact number and email are required, and check-out must be after check-in.
- **WhatsApp · Australia / WhatsApp · Sri Lanka** each open `https://wa.me/<number>?text=…` with the whole inquiry prefilled. The site then says: *“Your inquiry has been prepared in WhatsApp. Please tap Send to complete it.”*
- **Continue via Email** opens the guest’s email app addressed to `jayvillegrove@gmail.com`, with the subject *“Jay Ville Grove — Stay & Experiences Inquiry”* and the inquiry in the body. If the message is too long for a mail link, it is copied to the clipboard and the guest is asked to paste it.
- Nothing is sent automatically, and the site never claims a message was sent. A *Copy inquiry* fallback is always available.
- The draft and the selected experiences are kept for the browser session, so guests can move between pages without losing anything. Experience buttons link to `/inquiries?add=<experience>`, which preselects that experience.

No backend or third-party form service is involved.

## 3. Running the site

Requires Node.js 20.9 or newer. (During the build, Node 24 LTS was installed for this user only at `~/.local/share/node`; add `~/.local/share/node/bin` to your `PATH`, or install Node from nodejs.org.)

```bash
npm install
npm run dev          # http://localhost:3000
npm run build        # production build
npm start            # serve the production build
npm run lint
npm run typecheck
npm run test:e2e     # public-site QA (needs `npm start` running; BASE=http://localhost:3000 by default)
npm test             # booking engine unit + integration tests (embedded Postgres, RLS active)
npm run test:booking # booking + dashboard browser test (needs `NEXT_PUBLIC_BOOKING_SYSTEM=on npm run dev`; BASE=http://localhost:3200 by default)
npm run db:migrate   # apply supabase/migrations to DATABASE_URL (production database)
```

**Local booking system.** With no `DATABASE_URL`, `npm run dev` uses an embedded Postgres in `./.data/pglite` (git-ignored) and a development sign-in. The test logins (`owner@`, `manager@`, `staff@jayvillegrove.test`) are listed on `/admin/login`. Their password is `DEV_LOGIN_PASSWORD`, which defaults to `jayville-dev-only`. Delete `.data/` to start fresh. Neither the development sign-in nor the test calendar fixtures (`fixture:airbnb-sample`, etc.) work in a production build.

**Production booking system.** It needs a Supabase project and the variables in `.env.example`; follow [docs/GO-LIVE.md](docs/GO-LIVE.md). Without `DATABASE_URL`, a production `/book` page falls back to the email inquiry form, and `/admin` reports that sign-in is not configured.

The QA suite uses Playwright. On a new machine, run `npx playwright install chromium` once.

## 4. Deploying to Vercel

1. Push this folder to a Git repository and import it in Vercel. The framework is detected automatically.
2. Add the environment variables from §1–2, especially `NEXT_PUBLIC_SITE_URL` once you have a domain, plus the booking-system variables in [docs/GO-LIVE.md](docs/GO-LIVE.md). Do not deploy the booking system publicly until the owner has approved it.
3. Deploy. `.vercelignore` keeps the 166 MB of original photographs (`/Images`) and the raw AI files (`/assets`) out of the deployment; only the optimised copies in `/public` are needed.

> Keep a separate backup of `/Images`. Those are your originals.

## 5. Images (pre-optimised for speed)

The site never converts images while visitors wait. Every photo is prepared once, ahead of time:

- **`npm run images`** reads the originals (`/Images`, `/assets/experiences`) and writes **AVIF + WebP** versions in 10 widths (128–2400 px, listed in `src/lib/image-widths.json`) to `/public/img/…`. GPS data is removed, and copyright (or AI-disclosure) metadata is embedded. AVIF encoding is slow: a full run takes **about 25–30 minutes**. Run it only when photos change; the results are committed with the site.
- **`<Img>`** (`src/components/Img.tsx`) replaces `next/image`. It outputs a `<picture>` element: modern browsers get the smaller AVIF, older ones WebP, and every file is a static, cacheable file. Phone heroes use art-directed **portrait crops** (`mobileSrc`), so they are sharp on tall screens.
- **Adding or replacing a villa photo:** put it in `/Images`, add or edit its entry in `src/data/photo-manifest.json`, run `npm run images villa`, then rebuild.
- **Replacing an experience illustration with a real photo:** save it as `assets/experiences/<same-name>.jpg` (delete the `.png`), run `npm run images experiences`, remove `illustrative` for that image in `src/app/(site)/experiences/page.tsx`, and update its alt text in `src/data/experiences.ts`.
- **Hero stills** (landscape and phone-portrait crops cut from the originals, watermarks excluded): `npm run images heroes` (about 20 s), or one crop only, e.g. `npm run images heroes hero-villa-terrace-portrait`. Phones get portrait crops of the Home and Villa heroes, so they download only the part of the photo they show.
- **Adding a width** to `src/lib/image-widths.json`: every image needs that size, so generate just it with `ONLY_WIDTHS=560 npm run images` (under a minute). Existing files are left alone.
- **Loading order:** photos on screen load first. Below them, each photo starts downloading about one screen before it is reached, and the wipe-in reveal waits (up to 1.5 s) for the photo instead of showing its blurred placeholder. Measure with `node scripts/perf-images.mjs` (`MOBILE=1 THROTTLE=1` simulates a mid-range phone on slow 4G).
- **Logo:** the official logo (`brand/jay-ville-grove-logo-original.jpg`) is used exactly as supplied. Only its empty margins are trimmed, and the palm-and-V mark is cropped from it. Ask your designer for an SVG master for the sharpest result.
- The earlier Higgsfield films were switched off at your request. The encoded files are kept in `assets/higgsfield/web-encoded/`, and a video slot remains in `site.heroVideo`.

### Why it is fast
| Measure | Before | Now |
|---|---|---|
| Server time per image, first visit | 600–3,000 ms (converted on demand) | ~5–30 ms (static file) |
| Images downloaded by a page | included other pages’ heroes via prefetch | only its own |
| Content reveal | waited for the animation library | native browser observer, plus a 2.5 s failsafe |
| Phone hero | landscape stretched (soft) | portrait crop, sharp, ~70–120 KB |

## 6. Brand system

Colours were measured from the official logo and are defined once in `src/app/globals.css`:

| Token | Hex | Use |
|---|---|---|
| `palm` | `#193B2F` | Primary: headings, buttons, footer |
| `palm-950` | `#17261F` | Deep botanical charcoal |
| `gold` | `#B3953D` | Logo gold: fine lines, dividers, icons only |
| `gold-ink` | `#7A6322` | Gold for small text on light grounds (AA contrast) |
| `gold-soft` | `#CDB46A` | Gold for text on dark green (AA contrast) |
| `ivory` | `#EDEAD7` | Logo ground: primary canvas |
| `sand` | `#DDD5BD` | Supporting neutral |

Type: **Cormorant Garamond** for display headings, **Marcellus** for the uppercase labels (its flared capitals echo the logo lettering), and **Manrope** for body text.

## 7. SEO & AI search

**Full playbook, including the launch checklist for Google Business Profile, Search Console, Bing and reviews: `docs/SEO-AI-SEARCH.md`.**

Each page has a unique title, description, canonical URL and Open Graph image. Structured data is one linked graph: `WebSite`, `LodgingBusiness`, `House` (4 bedrooms, 4 bathrooms), drive times, experiences, `FAQPage`, `ImageGallery`, `Place` and breadcrumbs. It uses verified facts only, with no ratings or prices. `/sitemap.xml` (with images), `/robots.txt` (AI crawlers allowed), `/llms.txt` and `/llms-full.txt` are generated from the same configuration.

## Project structure

```
src/
  app/(site)/          public pages (static) + /book booking flow
  app/admin/           sign-in, set-password, and the (panel) dashboard pages
  app/api/             calendar export feed, scheduled calendar sync
  app/                 root layout, sitemap, robots, llms.txt, icons
  proxy.ts             session refresh + sign-in redirect for /admin
  actions/             server actions (booking form, every dashboard form)
  server/              db (Supabase Postgres / PGlite), auth, services (bookings, finance,
                       housekeeping, reports…), channels (iCal import/export, safe fetch)
  lib/booking/         dates, money, pricing, status rules, validation schemas
  components/booking/  availability calendar + booking flow
  components/admin/    dashboard UI kit
  components/          Header, Footer, Logo, Motion (GSAP), HeroVideo, ui
    experiences/       experience inquiry buttons, experience planner
    inquiry/           InquiryForm, ExperienceMultiSelect
    gallery/           Gallery + lightbox
  config/site.ts       ← owner configuration
  data/                experiences, FAQ, photo manifest + generated metadata
  lib/                 inquiry (validation, WhatsApp/mailto builders), session store, SEO helpers
supabase/migrations/  database schema, constraints and RLS policies
tests/                 vitest suites + iCal fixtures (tests/fixtures/ics)
scripts/
  prepare-images.mjs   image pipeline
  qa.mjs               public-site end-to-end QA suite
  e2e-booking.mjs      booking + dashboard end-to-end suite
  db-migrate.mjs       production migration runner
docs/                  owner guide, go-live checklist, platform reference, QA report, SEO, owner confirmation list
```
