import { site, type ExperienceKey } from "@/config/site";
import imageMeta from "./experience-image-meta.generated.json";

/** The six options guests can select in the inquiry form. */
export type ActivityId = ExperienceKey;

export const activities: { id: ActivityId; label: string; short: string }[] = [
  { id: "ayurveda-massage", label: "Ayurvedic Massage at the Villa", short: "In-villa Ayurvedic massage" },
  { id: "ayurveda-consultation", label: "Ayurvedic Consultation / Hospital Visit", short: "Ayurvedic consultation" },
  { id: "yoga", label: "Yoga in Nature", short: "Yoga in nature" },
  { id: "paddy-walk", label: "Paddy Field Walk / Village Tour", short: "Paddy field walk" },
  { id: "village-cooking", label: "Traditional Village Cooking Experience", short: "Village cooking" },
  { id: "coconut-harvest", label: "Coconut Harvest Experience", short: "Coconut harvest" },
];

export const availableActivities = activities.filter((a) => site.experiences[a.id].available);

export function isActivityId(value: string): value is ActivityId {
  return activities.some((a) => a.id === value);
}

export function activityLabel(id: ActivityId) {
  return activities.find((a) => a.id === id)?.label ?? id;
}

export type IllustrativeImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  blurDataURL?: string;
};

const metaMap = imageMeta as Record<string, { width: number; height: number; blurDataURL: string }>;

function img(slug: string, alt: string): IllustrativeImage {
  const m = metaMap[slug] ?? { width: 1600, height: 1067, blurDataURL: undefined };
  return { src: `/img/experiences/${slug}`, alt, width: m.width, height: m.height, blurDataURL: m.blurDataURL };
}

export type Experience = {
  id: string;
  number: string;
  title: string;
  headline: string;
  intro: string;
  body: string[];
  details: string[];
  seasonal?: string;
  images: IllustrativeImage[];
  /** Inquiry options shown on this experience. */
  options: { activity: ActivityId; title: string; description: string }[];
  tone: "ivory" | "sand" | "green";
};

export const experienceHero = img(
  "paddy-dawn",
  "Illustrative image: mist rising over green Sri Lankan paddy fields at sunrise, framed by coconut palms",
);

const experiencesAll: Experience[] = [
  {
    id: "ayurvedic-wellness",
    number: "01",
    title: "Ayurvedic Wellness",
    headline: "Restore balance. Reconnect with yourself.",
    intro:
      "Ayurveda has shaped Sri Lankan wellbeing for centuries — warm herbal oils, unhurried hands and an attentive approach to the whole person.",
    body: [
      "Two quite different paths are available on request. For pure relaxation, a massage can be arranged in the privacy of the villa, so you need not leave the calm of the garden. For guests who would like a fuller consultation, we can help arrange a visit to an Ayurvedic provider in the Yakkala area.",
      "Massage is offered for relaxation and comfort. It is not medical treatment, and we make no promise of therapeutic outcomes. Please share any health considerations with the practitioner, and consult your own doctor if you are unsure.",
    ],
    details: ["Arranged on request", "Subject to provider availability", "Confirmed before your stay"],
    images: [
      img("ayurveda-oils", "Illustrative image: brass bowls of warm herbal oil, folded cotton cloths and herbal poultices on a teak tray"),
      img("ayurveda-herbal", "Illustrative image: a stone mortar and pestle with dried herbs, cinnamon, turmeric and clay pots of herbal decoction"),
    ],
    options: [
      {
        activity: "ayurveda-massage",
        title: "Ayurvedic Massage at the Villa",
        description:
          "A relaxing massage session in the privacy of the villa. Timing, therapist and charges are confirmed with you in advance.",
      },
      {
        activity: "ayurveda-consultation",
        title: "Ayurvedic Consultation / Hospital Visit",
        description:
          "Help arranging a visit to an Ayurvedic provider near Yakkala. Appointments, any treatment and transport are arranged and confirmed separately.",
      },
    ],
    tone: "ivory",
  },
  {
    id: "yoga-in-nature",
    number: "02",
    title: "Yoga in Nature",
    headline: "Find your stillness.",
    intro: "Begin the day on the lawn, with birdsong in the palms and the light still soft.",
    body: [
      "A private, unhurried session in the garden — no studio, no crowd, simply breath, movement and the green around you. Sessions can suit complete beginners or experienced practitioners.",
      "Yoga is an optional experience arranged with an independent instructor, subject to their availability. Let us know your preferred time and level when you inquire.",
    ],
    details: ["Private sessions on request", "Subject to instructor availability", "All levels welcome"],
    images: [img("yoga-garden", "Illustrative image: a guest seated in meditation on a jute mat on a lawn surrounded by coconut palms in morning light")],
    options: [
      {
        activity: "yoga",
        title: "Yoga in Nature",
        description: "A private session in the garden. Timing and instructor are confirmed before your stay.",
      },
    ],
    tone: "sand",
  },
  {
    id: "paddy-field-walks",
    number: "03",
    title: "Paddy Field Walks",
    headline: "Walk through the living landscape.",
    intro: "Rice has been grown in these lowlands for generations. The fields are where village life still keeps its rhythm.",
    body: [
      "Follow the narrow bunds between the paddies with a local guide, through open views, fresh air and the quiet work of the farming year. Depending on the season you may find flooded fields mirroring the sky, young green shoots, or ripening gold.",
      "Routes and timing are agreed with you in advance. The appearance of the fields changes through the year, and we cannot promise particular scenery or farming activity on a given day.",
    ],
    details: ["Guided walk on request", "Scenery varies by season", "Comfortable shoes recommended"],
    images: [
      img("paddy-walk", "Illustrative image: travellers following a local guide along a raised path between green rice paddies"),
    ],
    options: [
      {
        activity: "paddy-walk",
        title: "Paddy Field Walk / Village Tour",
        description: "A guided walk through the surrounding paddy landscape. Route and timing confirmed in advance.",
      },
    ],
    tone: "green",
  },
  {
    id: "village-cooking",
    number: "04",
    title: "Traditional Village Cooking",
    headline: "Discover the taste of Sri Lanka.",
    intro: "Scrape the coconut, temper the spices, and learn how a village kitchen turns simple ingredients into something memorable.",
    body: [
      "This is a hands-on experience rather than a meal simply served. Guests may help prepare dishes such as pol roti — coconut flatbread cooked on a hot griddle — fiery coconut sambol, traditional curries and rice-based village meals, depending on the day.",
      "Dishes follow the season and the market, so not every dish will always be available. The menu, dietary needs and how you would like to take part are agreed with you before booking.",
      "Back at the villa, the barbecue and the dedicated hopper and koththu stations keep the island’s favourite flavours close at hand.",
    ],
    details: ["Hands-on participation", "Seasonal ingredients", "Dietary needs discussed in advance"],
    images: [
      img("cooking-pol-roti", "Illustrative image: pol roti cooking on a black clay griddle over a wood fire, beside fresh coconut sambol"),
      img("cooking-rice-curry", "Illustrative image: red rice and curries in clay pots on a banana leaf with papadam, curry leaves and spices"),
    ],
    options: [
      {
        activity: "village-cooking",
        title: "Traditional Village Cooking Experience",
        description: "Cook alongside a local host. Menu and participation are confirmed before booking.",
      },
    ],
    tone: "ivory",
  },
  {
    id: "coconut-harvest",
    number: "05",
    title: "The Coconut Harvest",
    headline: "A glimpse into village life.",
    intro: "The coconut palm is woven through Sri Lankan life — food, oil, shade, craft and building.",
    body: [
      `The palms around the villa are harvested from time to time — ${site.experiences["coconut-harvest"].approximateCycle}, though never on a fixed date. If your stay coincides with a harvest, you may be able to watch the work and, where it is safe and appropriate, help with suitable ground-level tasks such as gathering.`,
      "Tree climbing and harvesting tools are never offered to guests. Any involvement is supervised and limited to safe activities.",
    ],
    details: ["Occasional and seasonal", "Supervised, ground-level involvement only", "Not guaranteed during any stay"],
    seasonal: "Seasonal — Subject to Harvest Schedule",
    images: [img("coconut-harvest", "Illustrative image: freshly harvested coconuts and orange king coconuts gathered beneath tall palms")],
    options: [
      {
        activity: "coconut-harvest",
        title: "Coconut Harvest Experience",
        description: "Let us know you are interested and we will tell you if a harvest is expected during your dates.",
      },
    ],
    tone: "sand",
  },
];

/** Experiences whose options are all switched off in the config are hidden. */
export const experiences = experiencesAll
  .map((e) => ({ ...e, options: e.options.filter((o) => site.experiences[o.activity].available) }))
  .filter((e) => e.options.length > 0);
