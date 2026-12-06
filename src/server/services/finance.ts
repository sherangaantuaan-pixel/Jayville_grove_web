import { isISODate } from "@/lib/booking/dates";
import { actorId, AppError, audit, requireRole, type Ctx } from "./context";

export const PAYMENT_METHODS = ["bank_transfer", "cash", "card_terminal", "online", "other"] as const;
export const PAYMENT_METHOD_LABEL: Record<(typeof PAYMENT_METHODS)[number], string> = {
  bank_transfer: "Bank transfer",
  cash: "Cash",
  card_terminal: "Card (terminal)",
  online: "Online payment",
  other: "Other",
};
export const EXPENSE_CATEGORIES = ["cleaning", "utilities", "pool", "repairs", "supplies", "staff", "marketing", "ota_commission", "other"] as const;
export const EXPENSE_LABEL: Record<(typeof EXPENSE_CATEGORIES)[number], string> = {
  cleaning: "Cleaning",
  utilities: "Utilities",
  pool: "Pool maintenance",
  repairs: "Repairs",
  supplies: "Supplies",
  staff: "Staff payments",
  marketing: "Marketing",
  ota_commission: "OTA commission",
  other: "Other",
};

/**
 * Balance of a reservation. "Booked value" is the owner-agreed total, falling back to the
 * website estimate. Payments are only what an administrator has recorded — never inferred.
 */
export async function reservationBalance(ctx: Ctx, reservationId: string) {
  const rows = await ctx.tx.query<{ value: number | null; paid: number; refunded: number; currency: string }>(
    `select coalesce(r.total_minor, r.quoted_total_minor) as value, r.currency,
            coalesce(sum(p.amount_minor) filter (where p.kind = 'payment'), 0) as paid,
            coalesce(sum(p.amount_minor) filter (where p.kind = 'refund'), 0) as refunded
       from public.reservations r left join public.payments p on p.reservation_id = r.id
      where r.id = $1 and r.property_id = $2 group by r.id`,
    [reservationId, ctx.propertyId],
  );
  const r = rows[0];
  if (!r) throw new AppError("not_found", "Reservation not found.");
  const net = Number(r.paid) - Number(r.refunded);
  return { valueMinor: r.value, paidMinor: Number(r.paid), refundedMinor: Number(r.refunded), netPaidMinor: net, balanceMinor: r.value == null ? null : r.value - net, currency: r.currency };
}

export async function recordPayment(
  ctx: Ctx,
  input: { reservationId: string; kind: "payment" | "refund"; amountMinor: number; method: string; receivedOn: string; reference?: string | null; notes?: string | null },
) {
  await requireRole(ctx, ["owner", "manager"]);
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new AppError("invalid", "Enter an amount greater than zero.");
  if (!isISODate(input.receivedOn)) throw new AppError("invalid", "Choose the date the money was received or refunded.");
  if (!PAYMENT_METHODS.includes(input.method as never)) throw new AppError("invalid", "Choose a payment method.");
  const res = await ctx.tx.query<{ currency: string; status: string }>(
    `select currency, status from public.reservations where id = $1 and property_id = $2 for update`,
    [input.reservationId, ctx.propertyId],
  );
  if (!res[0]) throw new AppError("not_found", "Reservation not found.");
  if (input.kind === "refund") {
    const bal = await reservationBalance(ctx, input.reservationId);
    if (input.amountMinor > bal.netPaidMinor) throw new AppError("invalid", "A refund cannot be larger than the amount received.");
  }
  const rows = await ctx.tx.query<{ id: string }>(
    `insert into public.payments (property_id, reservation_id, kind, amount_minor, currency, method, received_on, reference, notes, recorded_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
    [ctx.propertyId, input.reservationId, input.kind, input.amountMinor, res[0].currency, input.method, input.receivedOn, input.reference?.trim() || null, input.notes?.trim() || null, actorId(ctx)],
  );
  await audit(ctx, `payment.${input.kind}`, "payment", rows[0].id, { reservationId: input.reservationId, method: input.method });
  return rows[0].id;
}

export async function deletePayment(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner"]);
  const rows = await ctx.tx.query<{ id: string; reservationId: string }>(
    `delete from public.payments where id = $1 and property_id = $2 returning id, reservation_id as "reservationId"`,
    [id, ctx.propertyId],
  );
  if (!rows[0]) throw new AppError("not_found", "Payment not found.");
  await audit(ctx, "payment.delete", "payment", id, { reservationId: rows[0].reservationId });
}

export async function recordExpense(
  ctx: Ctx,
  input: { category: string; amountMinor: number; incurredOn: string; description: string; vendor?: string | null; attachmentUrl?: string | null },
) {
  await requireRole(ctx, ["owner", "manager"]);
  if (!EXPENSE_CATEGORIES.includes(input.category as never)) throw new AppError("invalid", "Choose a category.");
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new AppError("invalid", "Enter an amount greater than zero.");
  if (!isISODate(input.incurredOn)) throw new AppError("invalid", "Choose a date.");
  if (input.attachmentUrl && !/^https:\/\//i.test(input.attachmentUrl)) throw new AppError("invalid", "Receipt links must start with https://");
  const cur = await ctx.tx.query<{ currency: string }>(`select currency from public.properties where id = $1`, [ctx.propertyId]);
  const rows = await ctx.tx.query<{ id: string }>(
    `insert into public.expenses (property_id, category, amount_minor, currency, incurred_on, description, vendor, attachment_url, recorded_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [ctx.propertyId, input.category, input.amountMinor, cur[0].currency, input.incurredOn, input.description.trim(), input.vendor?.trim() || null, input.attachmentUrl?.trim() || null, actorId(ctx)],
  );
  await audit(ctx, "expense.create", "expense", rows[0].id, { category: input.category });
  return rows[0].id;
}

export async function deleteExpense(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner"]);
  const rows = await ctx.tx.query<{ id: string }>(`delete from public.expenses where id = $1 and property_id = $2 returning id`, [id, ctx.propertyId]);
  if (!rows[0]) throw new AppError("not_found", "Expense not found.");
  await audit(ctx, "expense.delete", "expense", id);
}
