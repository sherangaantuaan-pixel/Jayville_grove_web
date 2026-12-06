/**
 * Feature switches.
 *
 * The online booking system (/book) and the management dashboard (/admin) are fully built but
 * switched OFF for the launch: the website is a landing page whose "Book Your Stay" buttons lead to
 * the inquiry form, which hands each inquiry to WhatsApp or email.
 *
 * To switch the booking system back on later, set NEXT_PUBLIC_BOOKING_SYSTEM=on (with the database
 * and sign-in variables from docs/GO-LIVE.md) and redeploy. No code changes are needed.
 */
export const BOOKING_SYSTEM_ON = process.env.NEXT_PUBLIC_BOOKING_SYSTEM === "on";

/** Where every "Book Your Stay" button leads. */
export const BOOK_HREF = BOOKING_SYSTEM_ON ? "/book" : "/inquiries#inquiry-form";
