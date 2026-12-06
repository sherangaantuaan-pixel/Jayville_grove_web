"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { asSystem } from "@/server/db";
import { evaluateStay, submitBookingRequest } from "@/server/services/bookings";
import { getProperty } from "@/server/services/property";
import { deliverPending } from "@/server/services/notifications";
import { AppError } from "@/server/services/context";
import { bookingRequestSchema, fieldErrors, stayQuerySchema } from "@/lib/booking/schemas";
import type { Quote } from "@/lib/booking/pricing";

export type StayCheck =
  | { ok: true; available: boolean; quote: Quote }
  | { ok: false; problems: string[] };

/** Step 2: live availability + estimated price from the authoritative services. */
export async function checkStay(input: { checkIn: string; checkOut: string; adults: number; children: number }): Promise<StayCheck> {
  const parsed = stayQuerySchema.safeParse(input);
  if (!parsed.success) return { ok: false, problems: parsed.error.issues.map((i) => i.message) };
  try {
    return await asSystem(async (tx) => {
      const property = await getProperty(tx);
      const r = await evaluateStay(tx, property, parsed.data);
      if (!r.ok) return { ok: false as const, problems: r.problems };
      return { ok: true as const, available: r.available, quote: r.quote! };
    });
  } catch {
    return { ok: false, problems: ["Online availability is temporarily unavailable. Please send an inquiry and we will reply personally."] };
  }
}

export type RequestState = { errors?: Record<string, string>; message?: string };

async function clientKey() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

/** Step 5: Request to Book. Re-validated, rate-limited and re-checked on the server. */
export async function submitRequest(_prev: RequestState, form: FormData): Promise<RequestState> {
  const parsed = bookingRequestSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    if (errors.website || errors.startedAt) return { message: "Something went wrong — please try again." };
    return { errors, message: "Please check the highlighted fields." };
  }
  const v = parsed.data;
  if (Date.now() - v.startedAt < 2500) return { message: "Please take a moment to review your details, then submit again." };

  let destination: string;
  const key = await clientKey();
  try {
    const result = await asSystem((tx) =>
      submitBookingRequest(
        tx,
        {
          checkIn: v.checkIn, checkOut: v.checkOut, adults: v.adults, children: v.children, fullName: v.fullName, email: v.email,
          phone: v.phone, country: v.country, arrivalTime: v.arrivalTime, specialRequests: v.specialRequests, message: v.message,
        },
        { clientKey: key },
      ),
    );
    destination = result.kind === "created" ? `/book/request/${result.reference}?t=${encodeURIComponent(result.token)}` : `/book/request/${result.reference}?duplicate=1`;
  } catch (e) {
    if (e instanceof AppError) return { message: e.message };
    console.error("booking request failed", (e as Error).message);
    return { message: "We could not submit your request just now. Please try again, or contact us by email." };
  }
  // Owner email (best effort, after the request is safely stored).
  try {
    await asSystem(async (tx) => deliverPending(tx, (await getProperty(tx)).id));
  } catch (e) {
    console.error("owner notification delivery failed", (e as Error).message);
  }
  redirect(destination);
}
