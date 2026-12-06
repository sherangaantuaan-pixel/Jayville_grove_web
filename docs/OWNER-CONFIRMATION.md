# Information Needing Owner Confirmation

Nothing below has been invented on the website. Where a detail is unknown, the site either hides it or tells guests it will be confirmed with them. Once you confirm an item, update it in `src/config/site.ts` (or the file noted) and redeploy.

## Must do before launch

| # | Item | Current state on the site | Where to change |
|---|---|---|---|
| 1 | **Business WhatsApp number** | WhatsApp shown as “not yet available”; email works | `NEXT_PUBLIC_WHATSAPP_NUMBER` (README §2) |
| 2 | **Public domain / website address** | Not set (canonical URLs fall back to the Vercel address) | `NEXT_PUBLIC_SITE_URL` |
| 3a | ~~Drive times~~ | ✅ **Provided by owner:** airport ~35 min, Colombo ~45 min, south coast up to ~1.5 hrs via Kadawatha, Kandy ~2.5 hrs. Shown as approximate, by car, traffic-dependent. Edit in `site.travel` |
| 3b | **Map coordinates (latitude/longitude)** from your Google listing | Not set. Adding them to `site.location.geo` strengthens “near me” matching |
| 3 | **Location wording “Gampaha, Western Province, Sri Lanka”** | Shown publicly. Taken from your own photo watermark “Jay Ville Grove · Gampaha”. No street address, map pin or distances are shown | `site.location` |
| 4 | **Google Business Profile link** | `https://share.google/JT9Tu2EGRYoamozfv` is used. In a real browser it resolves to a Google search for “Jay Ville Grove” tied to a specific business entity (`kgmid=/g/11zf69k_yw`, local listing). Google blocked automated viewing, so the address, rating and photos on the listing could **not** be checked. Please open the link yourself and confirm it is your listing | `NEXT_PUBLIC_GOOGLE_PROFILE_URL` |
| 5 | **Logo master file** | The supplied logo is a 1024 px flattened JPEG. It is used as-is on ivory backgrounds and on an ivory plate in the dark footer | Ask your designer for an **SVG** or **transparent PNG** |

## Property facts to confirm

| # | Question | Notes |
|---|---|---|
| 6 | Maximum number of guests | Not published. The site asks guests for their group size |
| 7 | Check-in and check-out times | The site says “confirmed with your booking” |
| 8 | ~~Number of bedrooms and bathrooms~~ | ✅ **Confirmed by owner: 4 bedrooms, 4 bathrooms.** Applied across the site, the Q&A, structured data and llms.txt. To change it later, edit `BEDROOMS` / `BATHROOMS` at the top of `src/config/site.ts` |
| 9 | Are bathrooms en-suite? | Not claimed. The bedroom photos show en-suite doors, but this is not stated as fact |
| 10 | Exclusive use of the whole villa? | The site says “private villa” and “private swimming pool” as briefed, but does not explicitly promise exclusive use |
| 11 | Other amenities (Wi-Fi, TV, hot water, generator/backup power, garden lighting, ceiling fans, outdoor shower, security) | Several are visible in the photos (TV, ceiling fans, garden lamps) but are **not listed** until you confirm them |
| 12 | Housekeeping, cooking/chef service, breakfast | Not claimed. The Q&A invites guests to ask |
| 12a | **BBQ, hopper station, koththu station** (✅ confirmed as facilities): are they self-service, or is a cook/attendant provided? Are there charges? Where are they (pool terrace, garden)? | The site lists them as facilities and says “ask us how they can be used or arranged”. Add the answer to `site.foodStations.arrangement` |
| 13 | Rates, deposit and cancellation policy | Not published. The Q&A says terms are shared before booking |
| 14 | Children, pets, smoking, events | Not published |
| 15 | Airport transfers | Q&A says “mention it in your inquiry”, with no promise |
| 16 | Social media accounts | None shown until added |

## Experiences to confirm

| # | Question |
|---|---|
| 17 | In-villa Ayurvedic massage: who provides it, typical session length and cost. The site promises nothing beyond “subject to availability” |
| 18 | Ayurvedic consultation: is the Yakkala-area provider confirmed? No provider is named. You may add a name once you have their permission |
| 19 | Yoga: is there a regular instructor? Which times and levels? |
| 20 | Paddy walk / village tour: route, length, guide, cost |
| 21 | Village cooking: host, location (at the villa or in the village?), example menu, duration, cost |
| 22 | Coconut harvest: the “roughly every two months” wording, and what guests may safely do |
| 23 | Real photographs of any experience. These can replace the AI illustrations (README §5) |

## Photography

| # | Item |
|---|---|
| 24 | Unwatermarked originals would give cleaner hero crops. The current photos carry the logo top-left and “Jay Ville Grove · Gampaha” bottom-right |
| 25 | Daylight photos of the kitchen and the remaining bedrooms would strengthen The Villa page. The evening kitchen photos have a pink colour cast. With **four** bedrooms confirmed, a clear photo of each would help guests |
| 25a | **Photos of the BBQ, hopper station and koththu station.** The Outdoor Dining sections are typographic for now: AI images were deliberately not used for real property features. Photos (ideally with hoppers or koththu being made) would make this one of the strongest sections |
| 26 | A wide exterior at golden hour or dusk would make an excellent alternative hero |

## Booking system (added 23 November 2026)

Enter these in the dashboard: **/admin → Property Settings**. No code change or redeploy is needed. Until they are set, the booking page offers "request a quotation" and invents nothing.

| # | Item | Notes |
|---|---|---|
| 27 | **Nightly rates** (base, weekend) and any seasonal rates | Currency is LKR. Weekend = Friday and Saturday nights by default |
| 28 | Cleaning fee, extra-guest fee (and from how many guests), service charge %, tax % | Leave at 0 if not charged |
| 29 | **Deposit %** and how guests pay it (bank transfer details are sent by you, not shown publicly) | Payments are recorded by hand. There is no online card payment yet |
| 30 | Minimum / maximum nights, maximum guests, turnaround days between stays | The website's public "maximum guests" (item 6, `site.stay.maxGuests`) should match the value set here |
| 31 | Check-in / check-out times | Also item 7. Set in both Property Settings and `site.stay` so the booking flow and the public pages agree |
| 32 | **Airbnb and Booking.com iCal export links** | Expected from the owner. Paste them in Channel Integrations ([OWNER-GUIDE.md](OWNER-GUIDE.md) §E) |
| 33 | **Approval to restore the paused Supabase project `jayville-grove`** and to use it for the booking database | Nothing has been changed there. See [GO-LIVE.md](GO-LIVE.md) §1 |
| 34 | Hosting plan: Vercel Hobby or Pro, and Supabase Free or Pro | Affects sync frequency and whether the database can pause ([GO-LIVE.md](GO-LIVE.md) §3, §5) |
| 35 | Email sending for notifications (a Resend account and a verified sending domain) | Optional. Without it, everything is visible in the dashboard and guest messages are sent by you |
| 36 | Names and emails of the manager and housekeeping staff to invite | Owner invites them from Staff & Access |
| 37 | **Bedroom count.** The booking-platform brief said *three* bedrooms; you previously confirmed **four bedrooms, four bathrooms** | The site keeps 4 / 4. Tell us if that has changed |

## Answered by the owner on 6 December 2026 (now on the site)

✅ Wi-Fi throughout the villa · ✅ smart TV · ✅ suitable for families, friends and everyone · ✅ all bedrooms air-conditioned · ✅ 4 bedrooms, each with an attached luxury bathroom, plus a powder room · ✅ pantry/dining area and fully equipped kitchen (oven, microwave, air fryer) · ✅ laundry · ✅ guests can cook, or a cook can be provided · ✅ housekeeping available as a separately charged add-on · ✅ check-in usually 2:30 pm, check-out 12 noon · ✅ pool, plenty of parking, BBQ · ✅ availability by email or WhatsApp: Australia +61 420 400 177, Sri Lanka +94 77 797 4072 · ✅ Booking.com listing.

This resolves items 1 (WhatsApp), 7 (check-in/out), 9 (en-suite bathrooms), 11 (Wi-Fi, TV), 12 (housekeeping, cook) and 12a (cook for BBQ/stations).

## Still open

| # | Item |
|---|---|
| 38 | **Airbnb listing link.** It could not be found by search, and Airbnb blocks automated lookups. Copy it from the Airbnb app (listing → Share → Copy link) and add it to `site.listings.airbnb` |
| 39 | **Guest reviews.** Booking.com and Airbnb block automated reading, so paste the review text (or send screenshots) and they go into `src/data/reviews.ts` exactly as written |
| 40 | "Cookies also provided" in the owner's note was read as **cooks** (a cook on request). Confirm, or tell us if complimentary cookies/snacks are meant |
| 41 | Is there a charge for the cook? The site currently says "on request" without mentioning price |
