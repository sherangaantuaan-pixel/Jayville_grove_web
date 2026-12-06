/**
 * Guest reviews shown on the Home page ("What our guests say").
 *
 * Only add REAL reviews, copied word for word from Booking.com or Airbnb, with the guest's first
 * name as shown there. Never edit a guest's words or invent a review.
 *
 * To add one, copy a block like this into the list below and save:
 *
 *   {
 *     quote: "The villa was beautiful and the pool was perfect for the kids…",
 *     name: "Sarah",
 *     country: "United Kingdom",      // optional
 *     date: "November 2026",          // as shown on the platform
 *     source: "Booking.com",          // or "Airbnb"
 *     score: "10",                    // optional, exactly as shown (e.g. "10" on Booking.com, "5★" on Airbnb)
 *   },
 *
 * While the list is empty, the section simply links guests to the reviews on each platform.
 * (Review markup for Google rich results is deliberately NOT added: Google does not allow
 * a business to mark up reviews of itself or reviews copied from other sites.)
 */
export type GuestReview = {
  quote: string;
  name: string;
  country?: string;
  date?: string;
  source: "Booking.com" | "Airbnb" | "Google";
  score?: string;
};

export const reviews: GuestReview[] = [];
