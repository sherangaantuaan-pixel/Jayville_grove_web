export const RESERVATION_STATUSES = ["pending", "awaiting_payment", "confirmed", "checked_in", "checked_out", "cancelled", "rejected"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

/** Statuses that hold dates. Mirrors the reservations_no_overlap exclusion constraint. */
export const BLOCKING_STATUSES: readonly ReservationStatus[] = ["awaiting_payment", "confirmed", "checked_in", "checked_out"];

/** Every permitted transition. Anything not listed is rejected on the server. */
export const TRANSITIONS: Record<ReservationStatus, readonly ReservationStatus[]> = {
  pending: ["awaiting_payment", "confirmed", "rejected", "cancelled"],
  awaiting_payment: ["confirmed", "cancelled"],
  confirmed: ["checked_in", "cancelled"],
  checked_in: ["checked_out"],
  checked_out: [],
  cancelled: [],
  rejected: [],
};

export function canTransition(from: ReservationStatus, to: ReservationStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export const STATUS_LABEL: Record<ReservationStatus, string> = {
  pending: "Request pending",
  awaiting_payment: "Approved — awaiting payment",
  confirmed: "Confirmed",
  checked_in: "Checked in",
  checked_out: "Checked out",
  cancelled: "Cancelled",
  rejected: "Declined",
};

export const SOURCES = ["direct", "airbnb", "booking_com", "manual", "other"] as const;
export type BookingSource = (typeof SOURCES)[number];
export const SOURCE_LABEL: Record<BookingSource, string> = {
  direct: "Direct website",
  airbnb: "Airbnb",
  booking_com: "Booking.com",
  manual: "Manual",
  other: "Other",
};
