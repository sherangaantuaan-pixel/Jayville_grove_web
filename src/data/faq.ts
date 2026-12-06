import { site } from "@/config/site";
import { numberWord } from "@/lib/format";
import { whatsappSentence } from "@/lib/whatsapp";

/**
 * Questions & Answers. Answers only state confirmed facts; where a detail is not yet
 * confirmed (see `site.policies` / `site.stay`), the answer invites guests to ask
 * instead of guessing. Update `src/config/site.ts` and these answers update too.
 */
export type QA = { q: string; a: string };
export type QAGroup = { id: string; title: string; items: QA[] };

const ask = "Please ask in your inquiry and we will confirm the details for your dates.";
const p = site.policies;
const loc = site.location;
const beds = numberWord(site.stay.bedrooms);
const kitchen = "a fully equipped kitchen with an oven, microwave, air fryer and refrigerator, plus a pantry and dining area";
const listingsList = [site.listings.bookingCom && "Booking.com", site.listings.airbnb && "Airbnb"].filter(Boolean).join(" and ");
/** Owner-provided approximate drive time, e.g. tt("airport") → "about 35 minutes". */
const tt = (id: string) => site.travel.items.find((i) => i.id === id)?.long ?? "a short drive";

export const faq: QAGroup[] = [
  {
    id: "accommodation",
    title: "Accommodation",
    items: [
      {
        q: "What is Jay Ville Grove?",
        a: `Jay Ville Grove is a private luxury villa in ${loc.area}, ${site.area.district.name}, in Sri Lanka’s ${loc.region}. It has ${beds} air-conditioned bedrooms, each with its own attached bathroom, a powder room, Wi-Fi throughout, smart TV, ${kitchen}, a private swimming pool, plenty of parking, a barbecue and dedicated hopper and koththu stations — set among coconut palms ${tt("airport")} from the airport and ${tt("colombo")} from Colombo. A cook and housekeeping can be arranged on request, and optional Sri Lankan experiences — Ayurveda, yoga, paddy-field walks, village cooking and the seasonal coconut harvest — can be added too.`,
      },
      {
        q: "Is Jay Ville Grove a hotel?",
        a: "No. Jay Ville Grove is a private villa, not a hotel — a home with its own pool, gardens, kitchen and outdoor cooking stations.",
      },
      {
        q: "Is the villa suitable for families and groups of friends?",
        a: `Yes. Jay Ville Grove suits families, groups of friends and everyone travelling together — ${beds} bedrooms, each with its own attached bathroom, a powder room, a private pool, Wi-Fi throughout and open living and dining spaces. Please share your group size in your inquiry so we can confirm the right arrangement.`,
      },
      { q: "Are the bedrooms air-conditioned?", a: `Yes. All ${beds} bedrooms are air-conditioned.` },
      {
        q: "Does every bedroom have its own bathroom?",
        a: `Yes. All ${beds} bedrooms have their own attached (en-suite) luxury bathroom, and there is also a separate powder room for guests.`,
      },
      { q: "Is there Wi-Fi?", a: p.wifi ?? ask },
      { q: "Is there a TV?", a: "Yes. The villa has smart TV access." },
      {
        q: "How many bedrooms and bathrooms does the villa have?",
        a: `Jay Ville Grove has ${site.stay.bedrooms} bedrooms, each with an attached bathroom (${site.stay.bathrooms} bathrooms in total), plus a powder room. All of the bedrooms are air-conditioned.`,
      },
      {
        q: "How many guests can stay?",
        a: site.stay.maxGuests
          ? `The villa welcomes up to ${site.stay.maxGuests} guests.`
          : "Please tell us the size of your group in your inquiry and we will advise on the best arrangement.",
      },
      {
        q: "What facilities are there for cooking and laundry?",
        a: `Everything you need, end to end: ${kitchen}, and laundry facilities with a washing machine. Outdoors there is a barbecue and dedicated hopper and koththu stations.`,
      },
      {
        q: "What are the check-in and check-out times?",
        a:
          site.stay.checkIn && site.stay.checkOut
            ? `Check-in is usually from ${site.stay.checkIn} and check-out is by ${site.stay.checkOut}. If you need different times, ask us and we will do our best to help.`
            : "Check-in and check-out times are confirmed with your booking.",
      },
      { q: "Is housekeeping included?", a: p.housekeeping ?? ask },
      { q: "Can you provide a cook?", a: p.cook ?? ask },
    ],
  },
  {
    id: "pool-parking",
    title: "Pool & Parking",
    items: [
      { q: "Does the villa have a swimming pool?", a: "Yes. The villa has its own private swimming pool, set in the lawn among coconut palms." },
      { q: "Is there parking?", a: "Yes. There is plenty of private parking space within the grounds." },
    ],
  },
  {
    id: "food",
    title: "Food & Outdoor Dining",
    items: [
      { q: "Is there a barbecue?", a: "Yes, the villa has a barbecue for open-air dinners." },
      {
        q: "What are the hopper and koththu stations?",
        a: "They are dedicated cooking stations for two Sri Lankan favourites. Hoppers (appa) are bowl-shaped pancakes of fermented rice flour and coconut milk, cooked in small curved pans; koththu is chopped roti stir-fried on a hot griddle with vegetables, egg or meat.",
      },
      {
        q: "What does “koththu” mean?",
        a: "Koththu (also written kottu) comes from the Tamil word for “chopped” — a nod to the roti that is chopped and stir-fried on the griddle, to a famous rhythmic clatter of steel blades.",
      },
      {
        q: "Can a cook prepare meals on the barbecue or the food stations?",
        a:
          site.foodStations.arrangement ??
          "Please ask in your inquiry and we will let you know how the barbecue and the hopper and koththu stations can be used or arranged for your stay.",
      },
      {
        q: "Can I cook my own meals?",
        a: `Yes. You are welcome to cook your own meals: there is ${kitchen}, as well as the barbecue and the hopper and koththu stations outdoors. If you would rather not cook, we can provide a cook on request.`,
      },
    ],
  },
  {
    id: "inquiries",
    title: "Inquiries & Availability",
    items: [
      {
        q: "How do I check availability and rates?",
        a: `Email us at ${site.contact.email}${whatsappSentence ? ` or message us on WhatsApp at ${whatsappSentence}` : ""}. You can also use the inquiry form on this website, which prepares your message for WhatsApp or email. We reply personally with availability and rates for your dates.`,
      },
      ...(listingsList
        ? [
            {
              q: `Can I book Jay Ville Grove on ${listingsList}?`,
              a: `Yes. You can book Jay Ville Grove on ${listingsList}, where you can also read reviews from our guests. You are always welcome to book directly with us by email or WhatsApp instead.`,
            },
          ]
        : []),
      {
        q: "Does sending an inquiry confirm my booking?",
        a: "No. An inquiry is simply a request for information. Your stay is only confirmed once we have agreed the details with you in writing.",
      },
      {
        q: "Did my inquiry send automatically?",
        a: "No. The website opens WhatsApp or your email app with your message ready, but nothing is sent until you press send in that app.",
      },
      { q: "What is the cancellation policy?", a: p.cancellation ?? "Our cancellation terms are shared with you before you confirm a booking." },
      { q: "Is a deposit required?", a: p.deposit ?? "Payment and deposit terms are shared with you before you confirm a booking." },
    ],
  },
  {
    id: "experiences",
    title: "Experiences",
    items: [
      {
        q: "Are the experiences included in the stay?",
        a: "Experiences are optional and arranged on request with local providers. Availability, timing and any charges are confirmed with you before anything is booked.",
      },
      {
        q: "Can I choose more than one experience?",
        a: "Of course. Select as many as interest you in the inquiry form — or none at all — and we will let you know what can be arranged for your dates.",
      },
      {
        q: "Is yoga available every day?",
        a: "Yoga in the garden is arranged with an independent instructor, subject to their availability, so sessions are not scheduled daily by default. Let us know your preferred times.",
      },
      {
        q: "What will the paddy fields look like during my stay?",
        a: "The fields change through the farming year — flooded, freshly planted, green or ripening. We cannot promise particular scenery or farming activity on a given day.",
      },
      {
        q: "Will I cook in the village cooking experience?",
        a: "Yes — it is designed to be hands-on rather than a meal simply served. Dishes such as pol roti and coconut sambol are examples; the menu follows the season and is confirmed in advance, including any dietary needs.",
      },
    ],
  },
  {
    id: "wellness",
    title: "Wellness Arrangements",
    items: [
      {
        q: "What is the difference between the two Ayurvedic options?",
        a: "The in-villa Ayurvedic massage is a relaxation experience in the privacy of the villa. The Ayurvedic consultation is separate: we can help you arrange a visit to an Ayurvedic provider in the Yakkala area. Appointments, treatment and transport for a consultation are arranged and confirmed separately.",
      },
      {
        q: "Is the Ayurvedic massage a medical treatment?",
        a: "No. The in-villa massage is offered for relaxation. We make no medical or therapeutic claims. Please tell the practitioner about any health conditions, and consult your doctor if you are unsure whether massage is suitable for you.",
      },
    ],
  },
  {
    id: "seasonal",
    title: "Seasonal Activities",
    items: [
      {
        q: "When does the coconut harvest happen?",
        a: `The palms are harvested ${site.experiences["coconut-harvest"].approximateCycle}, but not on fixed dates, so we cannot guarantee a harvest during any particular stay. Tell us you are interested and we will let you know if one is expected during your dates.`,
      },
      {
        q: "Can guests climb the trees or use the harvesting tools?",
        a: "No. For safety, tree climbing and harvesting tools are not offered to guests. Any involvement is supervised and limited to safe, ground-level tasks.",
      },
    ],
  },
  {
    id: "arrival",
    title: "Location & Getting Here",
    items: [
      {
        q: "Where is Jay Ville Grove?",
        a: `Jay Ville Grove is a private villa in ${loc.area}, ${site.area.district.name}, in Sri Lanka’s ${loc.region} — about ${tt("colombo")} by car from Colombo and ${tt("airport")} from Bandaranaike International Airport. ${loc.arrivalNotes ?? "Detailed directions are shared with you directly."}`,
      },
      {
        q: "Is Jay Ville Grove a private villa in Sri Lanka’s Western Province?",
        a: `Yes. Jay Ville Grove is a private villa in ${site.area.district.name}, in Sri Lanka’s ${loc.region} — the same province as Colombo — about ${tt("colombo")} from the city and ${tt("airport")} from Bandaranaike International Airport.`,
      },
      {
        q: "Is Jay Ville Grove a private villa in Gampaha District?",
        a: `Yes. Jay Ville Grove is a private, whole-villa stay in ${loc.area}, ${site.area.district.name} — ${beds} bedrooms with attached bathrooms, a private pool and gardens of coconut palms, close to Colombo and the airport.`,
      },
      {
        q: "How far is Jay Ville Grove from the airport?",
        a: `Bandaranaike International Airport (CMB), Sri Lanka’s main international airport, is ${tt("airport")} away by car, depending on traffic. That makes the villa a convenient first or last night in Sri Lanka.`,
      },
      {
        q: "How far is Jay Ville Grove from Colombo?",
        a: `Colombo is ${tt("colombo")} away by car, depending on traffic — close enough for a day in the city, while the villa stays quiet among coconut palms.`,
      },
      {
        q: "Is Jay Ville Grove a good place to stay near Colombo airport?",
        a: `Yes. At ${tt("airport")} from Bandaranaike International Airport, it is a private, peaceful alternative to an airport hotel — with ${numberWord(site.stay.bedrooms)} bedrooms, a private pool and room for families and groups.`,
      },
      {
        q: "How long does it take to get down south from Jay Ville Grove?",
        a: `Join the expressway at nearby Kadawatha and you can reach the south coast in ${tt("south")}, depending on your destination and traffic.`,
      },
      {
        q: "How far is Kandy from Jay Ville Grove?",
        a: `Kandy, Sri Lanka’s hill-country cultural capital, is ${tt("kandy")} away by car.`,
      },
      {
        q: "Which expressway is closest?",
        a: "The expressway network is joined at nearby Kadawatha, a suburb of Gampaha. The Outer Circular Expressway links through to the Southern Expressway towards the south coast.",
      },
      {
        q: "Can you arrange airport transport?",
        a: p.airportTransfers ?? "Please mention it in your inquiry and we will let you know what can be arranged.",
      },
      {
        q: "What is there to see in Gampaha?",
        a: "Gampaha is known for the Henarathgoda (Gampaha) Botanical Garden, one of Sri Lanka’s six botanical gardens. Around the villa, guests can ask about paddy-field walks, village cooking and the seasonal coconut harvest.",
      },
      {
        q: "How can I contact you?",
        a: `By email at ${site.contact.email}${whatsappSentence ? `, or on WhatsApp at ${whatsappSentence}` : ""}. You can also view our Google Business Profile.`,
      },
    ],
  },
];
