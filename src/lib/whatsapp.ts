import { site } from "@/config/site";
import { normaliseWhatsAppNumber } from "@/lib/inquiry";

export type WhatsAppLine = { country: string; display: string; number: string };

/** The villa's WhatsApp numbers that are valid international numbers, in the owner's order. */
export const whatsappLines: WhatsAppLine[] = site.contact.whatsapp
  .map((w) => ({ ...w, number: normaliseWhatsAppNumber(w.number) }))
  .filter((w): w is WhatsAppLine => Boolean(w.number));

/** "+61 420 400 177 (Australia) or +94 77 797 4072 (Sri Lanka)" */
export const whatsappSentence = whatsappLines.map((w) => `${w.display} (${w.country})`).join(" or ");
