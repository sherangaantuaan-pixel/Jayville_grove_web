# Jay Ville Grove — Booking & Property Management Platform

Technical reference for the booking system and the private `/admin` dashboard: architecture, what is built, how it was verified, and where it could go next.

- Setting up credentials and going live: [GO-LIVE.md](GO-LIVE.md)
- Day-to-day use by the owner, including connecting Airbnb and Booking.com: [OWNER-GUIDE.md](OWNER-GUIDE.md)

---

## A. Architecture summary

One Next.js 16 application serves both the public website and the private dashboard. The dashboard is not a separate public app. Every admin request is authenticated on the server, and every database query runs under Row Level Security as the signed-in member.

```
                      ┌──────────────────────── Next.js (Vercel) ────────────────────────┐
 Guest browser  ───▶  │ Public site (static)  /book (server)  /book/request/[ref]        │
                      │        │                    │ server actions (zod-validated)     │
 Owner / team   ───▶  │ src/proxy.ts ─▶ /admin/* (server-rendered, role-checked)         │
                      │        │                    │                                    │
                      │        └──── src/server/services/*  (business rules, audit) ─────┤
                      │                             │  asUser(): set role authenticated   │
                      │                             │  + request.jwt.claims  → RLS        │
                      │ /api/cron/sync-calendars ───┤  asSystem(): trusted jobs only      │
                      │ /api/calendar/<token>.ics ──┘                                    │
                      └───────────────┬───────────────────────────────┬──────────────────┘
                                      │                               │
                          Supabase Postgres + Auth          Airbnb / Booking.com
                          (RLS on every table)              iCal feeds (read via safe fetch;
                                                            our export feed read by them)
```

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 16.4 App Router, React 19, TypeScript strict | Public pages stay static; `/book`, `/admin/*` and `/api/*` are dynamic |
| Database | PostgreSQL: Supabase in production, embedded PGlite in development and tests | Same SQL migrations in both (`supabase/migrations/`) |
| Auth | Supabase Auth (email + password, invitations, password reset) | Development uses a signed local cookie that is **hard-disabled in production** |
| Authorisation | `memberships` table (owner / manager / staff) + RLS policies + server-side `requireRole` | Never based on editable user metadata |
| Validation | zod on every server action | Dates, guests, money and URLs are re-validated on the server |
| Calendar | ical.js parser, RFC 5545 export, SSRF-safe fetch (undici) | iCal only. No Airbnb or Booking.com API connection exists or is claimed |
| Email | Optional Resend. Owner alerts queue in the database | Guest messages are **drafts until a person approves them** |

### Data model (one migration: `20261123000001_core_schema.sql`)

`properties` → `units` (one default unit, "Entire villa") → `property_settings` (times, stay rules, rates, fees, tax, WhatsApp, staleness threshold).

Bookings: `guests`, `reservations` (reference `JVG-XXXXXX`, status, source, generated `stay daterange`, money in minor units), `reservation_status_history`, `availability_blocks`, `pricing_rules`.

Channels: `channel_connections` (Airbnb, Booking.com), `imported_events`, `sync_runs`, `export_feeds` (token stored only as a SHA-256 hash).

Money: `payments` (with a `refunds` view) and `expenses`.

Operations: `housekeeping_tasks`, `maintenance_requests`, `inventory_items`.

Communication and control: `message_templates`, `notifications`, `audit_logs`, `rate_limits`, `profiles`, `memberships`.

### How double bookings are prevented

1. **Database guarantee.** An exclusion constraint on `reservations` rejects any two overlapping stays for the same unit while either is `awaiting_payment`, `confirmed`, `checked_in` or `checked_out`:
   ```sql
   exclude using gist (unit_id with =, stay with &&) where (status in ('awaiting_payment','confirmed','checked_in','checked_out'))
   ```
   Stays are half-open ranges, so a check-out day can be the next guest's check-in day. This holds even if application code is bypassed. It is tested by inserting directly with SQL.
2. **Application checks under a lock.** Requests, approvals, date changes, manual bookings and blocks take a row lock on the unit and re-check owner blocks, imported OTA blocks and the configured turnaround days before writing.
3. **Pending requests do not hold dates.** Many guests may request the same dates. The first approval wins, and later approvals are refused with the reason shown.
4. **OTA honesty.** Approving while an Airbnb or Booking.com calendar is not connected, or is stale, succeeds with a warning to check that platform manually.

### Reservation lifecycle

```
pending ─┬─▶ awaiting_payment ─┬─▶ confirmed ─▶ checked_in ─▶ checked_out
         │                     └─▶ cancelled
         ├─▶ confirmed ─▶ (as above)          confirmed ─▶ cancelled
         ├─▶ rejected
         └─▶ cancelled
```

Every transition is recorded in `reservation_status_history` and `audit_logs`.

- **Confirming** creates pre-arrival and turnover cleaning tasks, and prepares a guest message **draft**.
- **Cancelling** releases the dates and cancels the automatic tasks.

### Roles

| | Owner | Manager | Staff |
|---|:-:|:-:|:-:|
| Reservations, guests, calendar, payments, expenses, reports, CSV | ✓ | ✓ | — |
| Housekeeping & maintenance | all | all | **only tasks assigned to them** |
| Inventory | edit | edit | view only |
| Message templates, approve guest drafts | ✓ | ✓ | — |
| Rates, property settings, channel links, export feeds | ✓ | — | — |
| Invite people, change roles | ✓ | view only | — |

Enforced three times over: in the navigation, in the server action (`requireRole`), and in the database (RLS). A staff member running SQL directly still cannot read guests or money; this is tested.

### Security measures

- Service-role key, database URL, calendar URLs, guest data and financial data are used only on the server. The built browser bundles were scanned for each of these strings and contain none of them.
- No public sign-up. The first owner is created only for an address in `OWNER_EMAILS`, and only while the property has no owner. Everyone else needs an invitation from the owner.
- Sign-in pages and `/admin/*` are `noindex` and `no-store`. `/admin`, `/api/` and `/book/request/` are disallowed in robots.txt.
- Booking form protection:
  - honeypot field and a 2.5-second minimum fill time;
  - rate limits: 5 per hour per connection (salted IP hash) and 4 per day per email;
  - duplicate-request fingerprinting.
- Guest status pages are reachable only with a private token. Only its hash is stored.
- Calendar import:
  - only `https` links on Airbnb or Booking.com hosts;
  - DNS checked against private and loopback addresses, with every redirect re-validated;
  - 15-second timeout and 2 MB cap;
  - our own export feed cannot be imported.
- Export feeds contain only "Not available" blocks for direct and manual bookings and owner blocks. They include no guest names and no OTA-sourced events, so no sync loops. Tokens are revocable.
- CSV exports neutralise spreadsheet-formula injection.
- The cron endpoint requires `Authorization: Bearer <CRON_SECRET>` (constant-time compare, minimum 16 characters).

---

## B. Features

### Fully implemented and tested

**Guest booking (`/book`)**
- Calendar with live availability.
- Stay rules: minimum and maximum nights, maximum guests, booking window and turnaround days.
- Itemised price estimate, or "request a quotation" when no rate is set. No price is ever invented.
- Guest details, Request to Book, a reference number, and an acknowledgment that clearly says *request received, not confirmed*.
- The page states plainly whether the Airbnb and Booking.com calendars are connected.

**Dashboard (`/admin`)**

| Area | What it does |
|---|---|
| Overview | Today's arrivals and departures, pending requests, stats and rule-based insights. Each insight explains why it appears |
| Reservations | List and filters; detail page; approve, reject, cancel, check in and check out; change dates (re-checked); manual reservations (sources: direct, Airbnb, Booking.com, manual for phone and walk-in, other); financial fields; status history |
| Availability calendar | Month view combining reservations, owner blocks and imported OTA blocks; add and remove blocks |
| Guests | Search, profile, stay history, notes |
| Payments | Record deposits, balances and refunds. Nothing counts as received until a team member records it. Balances can't go negative by mistake. The owner can delete entries |
| Revenue & expenses | Expense log by category |
| Reports | Monthly occupancy, average daily rate, revenue per available night, revenue, commission, expenses and profit, computed only from recorded reservations, payments and expenses. Nights blocked by an OTA calendar count as occupied but **carry no revenue**. Also outstanding balances and CSV exports |
| Housekeeping | Automatic pre-arrival and turnover tasks; assign; checklist; complete |
| Maintenance | Requests with priority, assignment and status |
| Inventory | Items, stock levels, adjustments, low-stock flags |
| Channel integrations | Airbnb and Booking.com cards ("Awaiting calendar URL" until a link is added), validation, Sync now, sync history, stale and error states, possible-double-booking flags, disconnect, and private export links (create and revoke) |
| Property settings | Times, stay rules, base and weekend rates, cleaning and extra-guest fees, service charge, tax, deposit, WhatsApp, notification email, staleness threshold, house rules, seasonal rates and length-of-stay discounts |
| Staff & access | Invite by email, change roles, deactivate |
| Messages | Templates with placeholders; drafts require human approval; "mark as sent" for messages sent by hand (e.g. WhatsApp) |

**Background jobs:** scheduled calendar sync (`/api/cron/sync-calendars`) and the delivery queue for owner notifications.

### Works now, needs configuration

| Item | Needs |
|---|---|
| Production database and sign-in | Supabase project + environment variables ([GO-LIVE.md](GO-LIVE.md)) |
| Airbnb / Booking.com import | The owner pastes each platform's iCal export link (expected tomorrow). No code change needed |
| Our calendar shown on Airbnb / Booking.com | The owner creates an export link and pastes it into each platform |
| Email delivery of owner alerts and approved guest messages | `RESEND_API_KEY` + `NOTIFY_FROM_EMAIL` (verified sending domain). Without them, messages stay in the dashboard |
| Prices on the booking page | The owner enters rates in Property Settings. Until then guests are offered a quotation |
| WhatsApp | Verified number in Property Settings and/or `NEXT_PUBLIC_WHATSAPP_NUMBER` |
| Frequent automatic sync | Vercel Pro, or an external scheduler on the Hobby plan (see GO-LIVE) |

### Deliberately deferred

| Item | Why |
|---|---|
| Online card payments (Stripe, PayHere, etc.) | Needs a merchant account, fees and a refund policy. Today payments are recorded manually |
| Airbnb / Booking.com APIs (two-way sync, prices, messages) | Partner access only. iCal is the supported route for an independent villa |
| Photo and document uploads (receipts, ID, maintenance photos) | Needs a Supabase Storage bucket and a retention policy for personal data |
| Automatic guest messaging | Off by design. Any automatic workflow must be explicitly enabled and tested first |
| Multiple units or properties | The schema supports it (`property_id`, `unit_id` everywhere); the interface currently assumes one villa |
| Dynamic pricing, channel-manager features | Out of scope; see section H |

---

## C. Verification report

All run on 23 November 2026 against this codebase.

| Suite | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | ✅ no errors |
| Lint | `npm run lint` | ✅ no warnings |
| Unit and integration tests (real Postgres via PGlite, RLS active) | `npm test` | ✅ **42 / 42** |
| Booking and admin end-to-end (browser, phone viewport) | `npm run test:booking` against `npm run dev` | ✅ **34 / 34** |
| Public site end-to-end (pages, SEO, accessibility, mobile, inquiry flow) | `npm run test:e2e` against `npm start` | ✅ **270 / 270** |
| Production build | `npm run build` | ✅ |
| Secret leakage scan of browser bundles | grep of `.next/static` | ✅ none found |
| Production with no database or auth configured | manual probe | ✅ fails closed. `/admin` → sign-in ("not configured"), cron 401, export 503, `/book` falls back to email inquiries |

### The 20 required scenarios

| # | Scenario | Proven by |
|---|---|---|
| 1 | Request for free dates is accepted as **pending** and the owner is notified | unit #1, e2e 6–7, 9 |
| 2–3 | Airbnb / Booking.com blocks are imported and make dates unavailable | unit #2/#3, e2e 20a |
| 4 | Two overlapping requests: first approval wins, second refused with reason | unit #4/#5 |
| 5 | Database rejects overlapping stays even when code is bypassed | unit #5 (direct SQL) |
| 6 | Back-to-back stays allowed; turnaround days respected | unit #6 |
| 7 | Owner blocks stop new requests; cannot block over a confirmed stay | unit #7, e2e 12 |
| 8 | Cancelling frees dates and cancels automatic tasks | unit #8 |
| 9 | Changing dates re-checks availability and moves tasks | unit #9 |
| 10 | Invalid dates and guest counts rejected on the server | unit #10, e2e "invalid details" |
| 11 | Requests accepted before OTA calendars are connected, with honest wording | unit #11, e2e 5, 10 |
| 12 | Stale calendars flagged and warned about on approval | unit #12 |
| 13 | Failed sync keeps existing blocks and records the error | unit #13 |
| 14 | Updated, cancelled and removed events are reflected | unit #14 |
| 15 | Re-importing the same feed is idempotent | unit #15 |
| 16 | A signed-in user without membership can do nothing; visitors are sent to sign-in | unit #16, e2e "unauthenticated" |
| 17 | Staff cannot see guests, reservations or money, even with direct SQL | unit #17, e2e staff checks |
| 18 | No rates → quotation; rates → itemised breakdown | unit #18, e2e "pricing not configured" |
| 19 | Identical resubmission is treated as a duplicate | unit #19, e2e duplicate |
| 20 | Manual reservations: confirmed, conflict-checked; OTA entries may overlap their own imported block | unit #20, e2e 13 |

Further checks: payments and refunds, report derivation, export feed safety, URL and SSRF validation, empty-feed protection, disconnect behaviour, manager limits, the cron secret, unknown export tokens, and no browser errors.

### Issues found and fixed during testing

- Retrying inside an aborted transaction failed → savepoint helper.
- A dev-only login hint was compiled into the browser bundle, and a dev helper was exported as a callable server action → both moved to server-only rendering.
- Several timing issues in the browser tests themselves (waiting on stale URLs, a two-step staff redirect).
- A corrupted local dev cache caused a reload loop. This was environmental, not a code defect.

### Not yet verified (needs live services)

Real Supabase Auth emails (invite and reset links), real Airbnb and Booking.com feeds, Resend delivery, and Vercel Cron in production. Each has a check in [GO-LIVE.md](GO-LIVE.md).

---

## H. SaaS opportunities

The schema is already multi-tenant in shape (every row carries `property_id`; roles are per property). Natural next steps, roughly in order of value:

1. **Multi-property owners.** Property switcher, consolidated reports, a unit per room for guesthouses.
2. **Online deposits.** A PayHere (Sri Lanka) or Stripe checkout attached to `awaiting_payment`, with webhooks recording payments automatically.
3. **Guest portal.** Extend `/book/request/[ref]` to show balance, arrival details, house rules and the experiences add-on.
4. **Owner mobile app / PWA.** Arrivals, approvals and cleaning checklists offline-first for staff.
5. **Smarter insights.** Pacing against last year, gap-night offers, rate suggestions. Keep them explainable, as today.
6. **Productised for other villas.** Onboarding wizard, per-tenant branding, a subscription tier (Supabase per tenant or a shared schema with RLS), and an iCal channel hub as the low-cost alternative to channel managers.
7. **Accounting export** (QuickBooks / Xero) and tax-ready reports for Sri Lankan tourism levies.
