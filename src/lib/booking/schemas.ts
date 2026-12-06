import { z } from "zod";
import { isISODate } from "./dates";

/** Shared validation — used in the browser for instant feedback and on the server as the authority. */
const isoDate = z.string().refine(isISODate, "Please choose a valid date.");

export const stayQuerySchema = z
  .object({
    checkIn: isoDate,
    checkOut: isoDate,
    adults: z.coerce.number().int().min(1, "At least one adult is required.").max(50),
    children: z.coerce.number().int().min(0).max(50),
  })
  .refine((v) => v.checkOut > v.checkIn, { message: "Check-out must be after check-in.", path: ["checkOut"] });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Please keep this under ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));

export const bookingRequestSchema = z
  .object({
    checkIn: isoDate,
    checkOut: isoDate,
    adults: z.coerce.number().int().min(1).max(50),
    children: z.coerce.number().int().min(0).max(50),
    fullName: z.string().trim().min(2, "Please enter your full name.").max(160),
    email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(254),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d\s().-]{7,25}$/, "Please enter a valid phone number, including the country code.")
      .refine((v) => v.replace(/\D/g, "").length >= 7, "Please enter a valid phone number, including the country code."),
    country: optionalText(80),
    arrivalTime: optionalText(40),
    specialRequests: optionalText(2000),
    message: optionalText(2000),
    acceptTerms: z.literal("on", { message: "Please confirm you have read how booking requests work." }),
    // Spam protection: hidden honeypot must stay empty; the form must not be submitted instantly.
    website: z.string().max(0).optional(),
    startedAt: z.coerce.number().int(),
  })
  .refine((v) => v.checkOut > v.checkIn, { message: "Check-out must be after check-in.", path: ["checkOut"] });

export type BookingRequestForm = z.infer<typeof bookingRequestSchema>;

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const k = String(issue.path[0] ?? "form");
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}
