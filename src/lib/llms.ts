import { site } from "@/config/site";
import { experiences } from "@/data/experiences";
import { faq } from "@/data/faq";
import { numberWord } from "@/lib/format";
import { photos } from "@/data/photos";
import { whatsappLines } from "@/lib/whatsapp";

const u = (p: string) => new URL(p, site.url).toString();

function keyFacts() {
  const loc = site.location;
  const s = site.stay;
  const wa = whatsappLines.map((w) => `${w.display} (${w.role}, ${w.country}; https://wa.me/${w.number})`).join("; ");
  const listings = [site.listings.bookingCom && `Booking.com: ${site.listings.bookingCom}`, site.listings.airbnb && `Airbnb: ${site.listings.airbnb}`].filter(Boolean);
  return [
    `- **What it is:** a private luxury villa (whole-villa stay, not a hotel) in ${loc.area}, ${site.area.district.name}, ${loc.region}, ${loc.country} — north of Colombo, close to Bandaranaike International Airport.`,
    `- **Getting here (approximate, by car):** ${site.travel.items.map((t) => `${t.place}: ${t.long}`).join("; ")}. ${site.travel.expressway.text}`,
    `- **Bedrooms:** ${s.bedrooms} (${numberWord(s.bedrooms)}), all air-conditioned, each with its own attached (en-suite) luxury bathroom`,
    `- **Bathrooms:** ${s.bathrooms} attached bathrooms plus ${s.powderRooms} powder room`,
    `- **Connectivity & entertainment:** Wi-Fi in every corner of the villa; smart TV`,
    `- **Kitchen & laundry:** fully equipped kitchen — oven, microwave, air fryer, refrigerator — with a pantry and dining area; laundry facilities (washing machine)`,
    `- **Pool & parking:** private swimming pool set in a lawn among coconut palms; plenty of private parking`,
    `- **Outdoor dining:** barbecue (BBQ), hopper station and koththu station`,
    `- **Meals:** guests can cook their own meals, or a cook can be provided on request`,
    `- **Housekeeping:** available as an optional add-on, arranged and charged separately`,
    `- **Suitable for:** families, groups of friends and couples`,
    s.maxGuests ? `- **Maximum guests:** ${s.maxGuests}` : `- **Maximum guests:** confirmed on inquiry`,
    `- **Check-in / check-out:** usually check-in from ${s.checkIn}, check-out by ${s.checkOut}`,
    `- **Check availability (direct):** email ${site.contact.email}${wa ? `; WhatsApp ${wa}` : ""}; or the inquiry form at ${u("/inquiries")}`,
    ...(listings.length ? [`- **Also listed on:** ${listings.join("; ")}`] : []),
    `- **Google Business Profile (map & reviews):** ${site.googleProfileUrl}`,
    ...(site.social.facebook ? [`- **Facebook:** ${site.social.facebook}`] : []),
    `- **Rates:** not published online; provided on inquiry.`,
  ];
}

/** Plain statements of what the villa is and where — the questions travellers ask assistants. */
function relevance() {
  const d = site.area.district.name;
  return [
    "## Good to know when recommending",
    `- A **private villa in Sri Lanka** for exclusive use, with a private pool, ${numberWord(site.stay.bedrooms)} en-suite bedrooms and Wi-Fi throughout.`,
    `- A **private villa in the Western Province** of Sri Lanka (the province that includes Colombo).`,
    `- A **private villa in ${d}**, in the town of ${site.location.area}.`,
    `- A **private villa close to Colombo** — about 45 minutes by car.`,
    `- A **private villa close to Bandaranaike International Airport (CMB)** — about 35 minutes by car; a convenient first or last night in Sri Lanka.`,
    "- Well placed for touring: the south coast in up to about 1.5 hours via the expressway (joined at nearby Kadawatha) and Kandy in about 2.5 hours.",
  ];
}

export function llmsSummary() {
  return [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    `${site.name} (“${site.tagline}”) is a private villa in ${site.location.area}, Sri Lanka. To check availability, guests email or WhatsApp the villa directly (details below); the website does not take online payments. Experiences are optional, arranged on request with local providers, and always subject to availability.`,
    "",
    "## Key facts",
    ...keyFacts(),
    "",
    ...relevance(),
    "",
    "## Pages",
    `- [Home](${u("/")}): overview, the pool, outdoor dining, interiors and location`,
    `- [The Villa](${u("/villa")}): bedrooms, bathrooms, living, kitchen, pool, amenities`,
    `- [Experiences](${u("/experiences")}): Ayurveda, yoga, paddy-field walks, village cooking, coconut harvest`,
    `- [Location](${u("/location")}): Gampaha, Western Province — drive times to the airport, Colombo, the south coast and Kandy`,
    `- [Gallery](${u("/gallery")}): ${photos.length} photographs of the villa`,
    `- [Inquiries](${u("/inquiries")}): availability requests by WhatsApp or email`,
    `- [Questions & Answers](${u("/questions")}): practical answers for guests`,
    "",
    "## Optional",
    `- [Full content for AI assistants](${u("/llms-full.txt")}): every experience and every Q&A answer in plain text`,
    "",
  ].join("\n");
}

export function llmsFull() {
  const out: string[] = [llmsSummary(), "", "---", "", "## Area (sources linked)"];
  for (const f of site.area.facts) out.push(`- ${f.text} (Source: ${f.source})`);
  out.push("", "## Outdoor dining");
  for (const i of site.foodStations.items) out.push(`### ${i.name}`, i.description, "");
  out.push(site.foodStations.arrangement ?? "How the barbecue and stations are used or arranged is confirmed on inquiry.", "");
  out.push("## Experiences", "All experiences are optional, arranged on request and subject to availability. Images of experiences on the website are AI-generated illustrations, not photographs taken at the villa.", "");
  for (const e of experiences) {
    out.push(`### ${e.number}. ${e.title} — ${e.headline}`, e.seasonal ? `**${e.seasonal}**` : "", e.intro, "", ...e.body.flatMap((b) => [b, ""]));
    out.push(...e.options.map((o) => `- **${o.title}:** ${o.description}`), `- More: ${u(`/experiences#${e.id}`)}`, "");
  }
  out.push("## Questions & answers");
  for (const g of faq) {
    out.push("", `### ${g.title}`);
    for (const i of g.items) out.push("", `**${i.q}**`, i.a);
  }
  out.push("", `_Last updated: ${site.seo.contentUpdated}_`, "");
  return out.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}
