/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  JAY VILLE GROVE — OWNER CONFIGURATION
 *  This is the single place to update business details shown across the site.
 *  Values left as `null` are hidden or replaced with an honest
 *  "please ask us" message, so nothing unverified is ever published.
 *
 *  Environment-dependent values (WhatsApp number, site URL) are read from
 *  environment variables — see `.env.example` and the README.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const env = (value: string | undefined) => (value && value.trim() ? value.trim() : null);

/** Room counts — change them here and every page, the Q&A and the structured data update. */
const BEDROOMS = 4;
/** Attached (en-suite) bathrooms — one per bedroom (owner-confirmed). */
const BATHROOMS = 4;
/** Guest powder room (WC + basin), in addition to the bathrooms. */
const POWDER_ROOMS = 1;
const WORD = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number) => WORD[n] ?? String(n);
const Word = (n: number) => word(n).charAt(0).toUpperCase() + word(n).slice(1);

export const site = {
  name: "Jay Ville Grove",
  tagline: "Nature, Heritage & Luxury Living",
  description:
    `Jay Ville Grove is a private luxury villa in Gampaha District, Western Province, Sri Lanka — ${word(BEDROOMS)} air-conditioned bedrooms, each with its own attached bathroom, plus a powder room, Wi-Fi throughout, a fully equipped kitchen, a private swimming pool, a barbecue and hopper and koththu stations, set among coconut palms about 35 minutes from Bandaranaike International Airport and 45 minutes from Colombo. Ideal for families and friends; a cook and housekeeping can be arranged on request.`,

  /** Public site address. Set NEXT_PUBLIC_SITE_URL in production. */
  url:
    env(process.env.NEXT_PUBLIC_SITE_URL) ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),

  contact: {
    email: env(process.env.NEXT_PUBLIC_CONTACT_EMAIL) ?? "jayvillegrove@gmail.com",
    /**
     * WhatsApp numbers provided by the owner (2026-12-06), in the order given.
     * `number` is international format without "+" or leading zeros (what wa.me expects).
     */
    whatsapp: [
      { role: "CEO / Founder", country: "Australia", display: "+61 420 400 177", number: "61420400177" },
      { role: "Hotel Manager", country: "Sri Lanka", display: "+94 77 797 4072", number: "94777974072" },
    ] as { role: string; country: string; display: string; number: string }[],
    /** Optional public phone number for calls, international format. */
    phone: null as string | null,
  },

  /**
   * The villa on booking platforms. Shown as "Also on Booking.com / Airbnb" links and in structured data.
   * Leave null until the exact listing URL is confirmed.
   */
  listings: {
    bookingCom: "https://www.booking.com/hotel/lk/jay-ville-grove.en-gb.html" as string | null,
    airbnb: "https://www.airbnb.com/rooms/1812651010367352613" as string | null,
  },

  /** Google Business Profile. The share link is retained until the full listing URL is confirmed. */
  googleProfileUrl: env(process.env.NEXT_PUBLIC_GOOGLE_PROFILE_URL) ?? "https://share.google/JT9Tu2EGRYoamozfv",

  location: {
    /** Shown publicly. Taken from the owner's own photo watermark ("Gampaha"). Confirm before launch. */
    area: "Gampaha",
    region: "Western Province",
    country: "Sri Lanka",
    countryCode: "LK",
    /** Full street address — keep null to share it only after a booking is confirmed. */
    streetAddress: null as string | null,
    postalCode: null as string | null,
    /** Only add coordinates once verified against the Google listing. */
    geo: null as { latitude: number; longitude: number } | null,
    /** Optional confirmed arrival notes (e.g. "Directions are shared with your booking confirmation."). */
    arrivalNotes: null as string | null,
  },

  stay: {
    /** Owner-confirmed usual times. `…Time` is 24-hour for structured data. */
    checkIn: "2:30 pm" as string | null,
    checkOut: "12 noon" as string | null,
    checkInTime: "14:30",
    checkOutTime: "12:00",
    /** Maximum number of guests. null = not published. */
    maxGuests: null as number | null,
    bedrooms: BEDROOMS,
    bathrooms: BATHROOMS,
    powderRooms: POWDER_ROOMS,
  },

  /** Only confirmed amenities. Add or remove lines freely. */
  amenities: [
    { label: `${Word(BEDROOMS)} bedrooms`, group: "Rooms" },
    { label: "Air-conditioned bedrooms", group: "Rooms" },
    { label: `${Word(BATHROOMS)} attached (en-suite) bathrooms`, group: "Rooms" },
    { label: "Powder room", group: "Rooms" },
    { label: "Wi-Fi throughout the villa", group: "Living" },
    { label: "Smart TV", group: "Living" },
    { label: "Living and dining areas", group: "Living" },
    { label: "Fully equipped kitchen", group: "Kitchen" },
    { label: "Pantry and dining area", group: "Kitchen" },
    { label: "Oven", group: "Kitchen" },
    { label: "Microwave", group: "Kitchen" },
    { label: "Air fryer", group: "Kitchen" },
    { label: "Refrigerator", group: "Kitchen" },
    { label: "Laundry facilities (washing machine)", group: "Living" },
    { label: "Private swimming pool", group: "Outdoors" },
    { label: "Plenty of private parking", group: "Outdoors" },
    { label: "Gardens with coconut palms", group: "Outdoors" },
    { label: "Barbecue (BBQ)", group: "Outdoor Dining" },
    { label: "Hopper station", group: "Outdoor Dining" },
    { label: "Koththu station", group: "Outdoor Dining" },
    { label: "Cook available on request", group: "Services" },
    { label: "Housekeeping available as an add-on", group: "Services" },
  ],

  /**
   * Outdoor dining facilities. `description` is shown on the Home and Villa pages.
   * `arrangement` explains how guests use them (self-catering, with a cook, charges…) —
   * leave null until confirmed and the site will invite guests to ask.
   */
  foodStations: {
    items: [
      {
        id: "bbq",
        name: "Barbecue",
        short: "BBQ",
        description: "A barbecue for unhurried, open-air dinners as the evening cools.",
      },
      {
        id: "hopper",
        name: "Hopper Station",
        short: "Hoppers",
        description:
          "Hoppers — appa — are Sri Lanka’s much-loved bowl-shaped pancakes of fermented rice flour and coconut milk, crisp at the edges and soft at the centre, cooked fresh in small curved pans.",
      },
      {
        id: "koththu",
        name: "Koththu Station",
        short: "Koththu",
        description:
          "Koththu is the island’s great street-food dish: chopped roti stir-fried on a hot griddle with vegetables, egg or meat, to the famous rhythmic clatter of the steel blades.",
      },
    ],
    arrangement:
      "Cook for yourselves with everything provided, or ask us to arrange a cook for your stay." as string | null,
  },

  /**
   * Booking information. Leave null until confirmed — the Q&A page will then
   * invite guests to ask rather than publishing an assumption.
   */
  policies: {
    booking: null as string | null,
    cancellation: null as string | null,
    deposit: null as string | null,
    housekeeping:
      "Housekeeping is not included in the stay by default, but we can provide it as an add-on — just ask when you inquire and it is arranged and charged separately." as string | null,
    wifi: "Yes. Wi-Fi reaches every corner of the villa." as string | null,
    /** Owner-confirmed: a cook can be provided on request. */
    cook: "Yes. We can provide a cook for your stay on request — or you are welcome to cook your own meals with everything provided. Let us know in your inquiry." as string | null,
    airportTransfers: null as string | null,
    children: null as string | null,
    pets: null as string | null,
    smoking: null as string | null,
  },

  /**
   * Experience availability. Set `available: false` to hide an experience from the
   * site and the inquiry form. `note` is shown beside the experience.
   */
  experiences: {
    "ayurveda-massage": { available: true, note: "Subject to therapist availability and confirmation." },
    "ayurveda-consultation": {
      available: true,
      note: "Assistance arranging a visit to an Ayurvedic provider in the Yakkala area. Consultation, treatment and transport are confirmed separately.",
    },
    yoga: { available: true, note: "Subject to instructor availability." },
    "paddy-walk": { available: true, note: "Scenery changes with the farming season." },
    "village-cooking": { available: true, note: "Menu and participation confirmed before booking." },
    "coconut-harvest": {
      available: true,
      note: "Seasonal — subject to the harvest schedule.",
      /** Approximate cadence. Displayed as an estimate, never a guarantee. */
      approximateCycle: "roughly every two months",
    },
  },

  /**
   * Search & AI-search settings.
   * `contentUpdated` is shown as “Last updated” and used in structured data — change it when you update facts.
   * Verification codes come from Google Search Console and Bing Webmaster Tools (env variables).
   */
  seo: {
    contentUpdated: "2026-12-06",
    googleVerification: env(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION),
    bingVerification: env(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION),
  },

  /**
   * Public, verifiable facts about the surrounding area (with sources). Shown on the Home page and Q&A,
   * and linked in structured data so search engines and AI assistants can place the villa precisely.
   * Never add distances or travel times here until they are measured.
   */
  area: {
    town: { name: "Gampaha", url: "https://en.wikipedia.org/wiki/Gampaha" },
    district: { name: "Gampaha District", url: "https://en.wikipedia.org/wiki/Gampaha_District" },
    province: { name: "Western Province", url: "https://en.wikipedia.org/wiki/Western_Province,_Sri_Lanka" },
    country: { name: "Sri Lanka", url: "https://en.wikipedia.org/wiki/Sri_Lanka" },
    facts: [
      {
        text: "Gampaha is a town in Gampaha District, Western Province, north of Sri Lanka’s capital, Colombo.",
        source: "https://en.wikipedia.org/wiki/Gampaha",
      },
      {
        text: "Gampaha District is also home to Bandaranaike International Airport, Sri Lanka’s main international airport.",
        source: "https://en.wikipedia.org/wiki/Bandaranaike_International_Airport",
      },
      {
        text: "The town is known for the Henarathgoda (Gampaha) Botanical Garden, one of Sri Lanka’s six botanical gardens.",
        source: "https://en.wikipedia.org/wiki/Henarathgoda_Botanical_Garden",
      },
      {
        text: "Yakkala, where guests can ask for help arranging an Ayurvedic consultation, is also in Gampaha District.",
        source: "https://en.wikipedia.org/wiki/Yakkala",
      },
    ],
  },

  /**
   * Approximate drive times provided by the owner (by car; traffic and time of day vary).
   * Shown on the Location page, Home, Villa, Q&A, structured data and AI summaries.
   */
  travel: {
    note: "Approximate drive times by car, provided by our team. Actual times depend on traffic and the time of day.",
    items: [
      {
        id: "airport",
        place: "Bandaranaike International Airport (CMB)",
        label: "Airport",
        time: "35 min",
        long: "about 35 minutes",
        detail: "Sri Lanka’s main international airport",
        url: "https://en.wikipedia.org/wiki/Bandaranaike_International_Airport",
      },
      {
        id: "colombo",
        place: "Colombo",
        label: "Colombo",
        time: "45 min",
        long: "about 45 minutes",
        detail: "Sri Lanka’s commercial capital",
        url: "https://en.wikipedia.org/wiki/Colombo",
      },
      {
        id: "south",
        place: "The south coast (“down south”)",
        label: "South coast",
        time: "1.5 hrs",
        long: "up to about 1.5 hours",
        detail: "via the expressway, joined at nearby Kadawatha",
        url: "https://en.wikipedia.org/wiki/E01_expressway_(Sri_Lanka)",
      },
      {
        id: "kandy",
        place: "Kandy",
        label: "Kandy",
        time: "2.5 hrs",
        long: "about 2.5 hours",
        detail: "the hill-country cultural capital",
        url: "https://en.wikipedia.org/wiki/Kandy",
      },
    ],
    expressway: {
      text: "Nearby Kadawatha, a suburb of Gampaha, is where you join Sri Lanka’s expressway network — the Outer Circular Expressway links through to the Southern Expressway for the south coast.",
      sources: ["https://en.wikipedia.org/wiki/Kadawatha", "https://en.wikipedia.org/wiki/E02_expressway_(Sri_Lanka)"],
    },
  },

  /** Host / owner introduction (strong trust signal for guests and search engines). Leave null until provided. */
  host: null as { name: string; intro: string } | null,

  social: {
    instagram: null as string | null,
    facebook: "https://www.facebook.com/share/18dieWsopc/" as string | null,
    tiktok: null as string | null,
    youtube: null as string | null,
  },

  /**
   * Hero film slot — currently OFF (a sharp still photograph is used instead).
   * To use a film later, place files in /public/video and set e.g.
   * { src1080: "/video/hero-1080.mp4", src720: "/video/hero-720.mp4", poster: "/img/hero/hero-pool-lawn" }.
   */
  heroVideo: null as { src1080: string; src720: string; poster: string } | null,
} as const;

export type ExperienceKey = keyof typeof site.experiences;

export const nav = [
  { href: "/", label: "Home" },
  { href: "/villa", label: "The Villa" },
  { href: "/experiences", label: "Experiences" },
  { href: "/location", label: "Location" },
  { href: "/gallery", label: "Gallery" },
  { href: "/questions", label: "Q&A" },
] as const;
