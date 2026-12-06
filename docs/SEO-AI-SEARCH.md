# SEO & AI-Search Playbook — Jay Ville Grove

## Honest expectations

No website can guarantee the #1 position on Google, or a mention by ChatGPT, Perplexity or Gemini. What decides it:

- **On the website.** Relevance, structure, speed, trust and freshness. ✅ This is now fully done; see Part A.
- **Off the website.** Your Google Business Profile, reviews, listings on other sites and mentions elsewhere. These matter **more** than the website for local searches such as “villas in Gampaha” or “villa near Colombo airport”. ⏳ Only you can do these; see Part B.

For local searches, Google ranks by **relevance, distance and prominence**. The website now gives Google every relevance signal. Distance comes from your Google listing’s pin. Prominence comes from reviews and mentions.

---

## Target searches

| Search people type | Where the site answers it |
|---|---|
| villas in Gampaha / villa Gampaha / Gampaha pool villa | Home, The Villa, Location (titles, H1s, opening paragraphs, structured data) |
| villas in Western Province Sri Lanka | Location page, Home, structured data (Western Province linked to Wikipedia) |
| villa near Colombo / luxury villa close to Colombo / luxury residence near Colombo | Location page (“45 minutes from Colombo”), Home title, Q&A |
| villa near Colombo airport / near Bandaranaike airport / stay near CMB | Location page (“35 minutes from BIA”), Q&A “good place to stay near the airport”, Home travel strip |
| private pool villa Sri Lanka, 4 bedroom villa Sri Lanka | The Villa (title “4-Bedroom Private Pool Villa, Gampaha”), structured data (House, 4 bedrooms, 4 bathrooms) |
| villa with BBQ / hoppers / koththu Sri Lanka | Home & Villa outdoor-dining sections, Q&A “What does koththu mean?” |
| Ayurveda / yoga / village cooking / paddy walk near Colombo | Experiences page + Q&A |
| how far is … from Colombo / airport / Kandy / south coast | Q&A (10 location answers), Location page, llms.txt |

---

## Part A — What is built into the website

**Technical**
- Every page is pre-rendered as fast static HTML. Lighthouse mobile: SEO 100, Accessibility 100, Best Practices 100, Performance about 90.
- Unique titles (≤ 65 characters) and meta descriptions (110–165 characters), self-referencing canonical URLs, Open Graph and Twitter cards.
- `robots` meta allows indexing with large image previews and full snippets.
- `robots.txt` explicitly allows the search and AI crawlers: Googlebot, Google-Extended, Bingbot, GPTBot, OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot, Claude-SearchBot, Applebot-Extended and others.
- `sitemap.xml` lists 7 pages, with image entries for every real villa photo and the illustrative experience images.
- `manifest.webmanifest`, favicons and `lang="en"`.
- Clean heading hierarchy (one H1 per page, no skipped levels, checked automatically) and descriptive alt text on every image.
- Verification hooks for Google Search Console and Bing Webmaster Tools (`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_BING_SITE_VERIFICATION`).

**Structured data (schema.org), one linked entity graph**
- `WebSite` → `LodgingBusiness` (Jay Ville Grove) → `House`, with 4 bedrooms, 4 bathrooms and amenities including the BBQ, hopper station and koththu station.
- Location is linked to Wikipedia entities, Gampaha → Gampaha District → Western Province → Sri Lanka, so search engines and AI know exactly where you are.
- The four drive times (airport, Colombo, south coast, Kandy) as structured properties, with a map link to your Google profile.
- Experiences as an offer catalogue and list of services, with no prices.
- Every page has a `WebPage` node with `dateModified` and a breadcrumb trail.
- Q&A uses `FAQPage` (41 questions), the gallery uses `ImageGallery` with photo credit and copyright, and the Location page uses a `Place`.
- No invented ratings, reviews or prices anywhere. These can get a site penalised.

**AI-search (ChatGPT, Perplexity, Claude, Gemini, Copilot)**
- Answer-first writing: each key page opens with a plain definition, such as “Jay Ville Grove is a private 4-bedroom villa in Gampaha…”, which is the passage AI tools quote.
- A dedicated **Location** page and **10 location Q&As** using your drive times: 35 min to the airport, 45 min to Colombo, up to 1.5 hrs to the south coast via Kadawatha, and 2.5 hrs to Kandy.
- Sourced facts with links to Wikipedia: Gampaha, the airport’s district, the Henarathgoda Botanical Garden, Yakkala, and the Kadawatha expressway. Cited facts are quoted more often by AI.
- `/llms.txt`, a concise summary for AI assistants, and `/llms-full.txt`, the complete villa, experiences and Q&A content as plain text.
- Visible **Last updated** dates on The Villa, Location and Q&A.
- **Image provenance:** real photos carry an embedded “camera capture” tag with © Jay Ville Grove credit. AI illustrations carry the IPTC “AI-generated” tag, which Google uses to label them. GPS data is removed from all photos.

All of this is generated from `src/config/site.ts`. Change a fact there and every page, the Q&A, structured data and AI files update together.

---

## Part B — Your launch checklist (this is what pushes you to the top)

### 1. Before launch
- [ ] Buy a domain, set `NEXT_PUBLIC_SITE_URL` (for example `https://www.your-domain.com`) and deploy. **Canonical URLs and the sitemap depend on this.**
- [ ] Add your verified WhatsApp number (`NEXT_PUBLIC_WHATSAPP_NUMBER`).
- [ ] Send us the **map coordinates** from your Google listing (latitude and longitude). Adding them to `site.location.geo` strengthens “near me” and distance matching.

### 2. Google Search Console (free, essential)
- [ ] Add the domain at search.google.com/search-console and put the verification code in `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`.
- [ ] Submit `https://<your-domain>/sitemap.xml`.
- [ ] Use “URL inspection → Request indexing” for `/`, `/location`, `/villa` and `/experiences`.

### 3. Bing Webmaster Tools (free; Bing’s index feeds ChatGPT Search and Microsoft Copilot)
- [ ] Add the site at bing.com/webmasters (you can import from Search Console) and set `NEXT_PUBLIC_BING_SITE_VERIFICATION`.
- [ ] Submit the sitemap.

### 4. Google Business Profile (the biggest factor for “villas in Gampaha”)
- [ ] Primary category: the closest available, such as **“Villa”** or **“Holiday home”**. Add secondary categories only where accurate.
- [ ] Website link: your new domain. Also add a link to `/inquiries` as the booking/appointment link.
- [ ] Business description: reuse the site wording, e.g. *“Private 4-bedroom pool villa in Gampaha, Western Province — about 35 minutes from Bandaranaike International Airport and 45 minutes from Colombo — with a BBQ, hopper and koththu stations, and Sri Lankan experiences on request.”*
- [ ] Attributes and amenities: pool, BBQ, parking, air conditioning, and Wi-Fi if available.
- [ ] Upload the daylight photos (the same ones used on the website) plus photos of the BBQ and stations.
- [ ] Make sure the pin is exactly on the villa, and the name is exactly **“Jay Ville Grove”**.
- [ ] Post a Google update monthly (new photos, seasonal coconut harvest, experiences).

### 5. Reviews (the main “prominence” signal; AI tools read them too)
- [ ] After every stay, send guests your Google review link. Aim for steady, genuine reviews.
- [ ] Reply to every review.
- Never buy or write reviews. This breaks Google’s rules and can get the listing removed.

### 6. Consistent listings (every one is a vote for your location)
Use **exactly the same** name, area (“Gampaha, Western Province, Sri Lanka”), email and website everywhere:
- [ ] Booking.com, Airbnb and/or Agoda, if you take bookings there
- [ ] Tripadvisor
- [ ] Bing Places for Business and Apple Business Connect (Apple Maps / Siri)
- [ ] Instagram and Facebook: add the links in `site.social` so they are linked in structured data
- [ ] Sri Lanka travel directories and tourism listings

### 7. Mentions elsewhere (strong for AI answers)
- Invite travel bloggers or Sri Lankan travel writers to stay. Articles such as “best villas near Colombo airport” are what AI tools cite most.
- Answer genuinely on Reddit (r/srilanka, r/travel) and travel forums when people ask where to stay near the airport. Disclose that you are the owner.
- A short YouTube walkthrough of the villa and the hopper/koththu stations. Google often cites YouTube in AI Overviews.

### 8. Keep it fresh
- Update `site.seo.contentUpdated` whenever you change facts.
- Fill in the open items in `docs/OWNER-CONFIRMATION.md` (Wi-Fi, check-in times, guest capacity, cooking arrangements). Every confirmed answer is a new fact search engines and AI can quote.
- Optional growth: a short guide page each season, e.g. “What to do near Gampaha”, “Day trip to Kandy from Gampaha” or “Hoppers and koththu explained”. Only real, useful content.

---

## Monthly check (15 minutes)

Search these in Google (private window), ChatGPT, Perplexity and Gemini, and note whether Jay Ville Grove appears:

1. villas in Gampaha
2. villa near Colombo airport
3. luxury villa near Colombo
4. private pool villa Western Province Sri Lanka
5. where to stay near Bandaranaike International Airport
6. villa with hoppers and koththu Sri Lanka

Track the results in a simple spreadsheet. Expect movement over **weeks to months** after launch, not days. Google Search Console’s *Performance* report shows which searches already bring visitors.
