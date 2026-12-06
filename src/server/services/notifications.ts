import type { Queryable } from "../db/types";
import { actorId, audit, AppError, requireRole, type Ctx } from "./context";

/**
 * Notification outbox. Rows are written inside the business transaction and delivered
 * afterwards. Guest-facing messages are created as DRAFTS and only sent after a human
 * reviews them (no automatic guest messaging).
 */
export type TemplateKey =
  | "inquiry_ack"
  | "request_received"
  | "booking_approved"
  | "payment_instructions"
  | "pre_arrival"
  | "welcome"
  | "checkout_reminder"
  | "review_request"
  | "booking_declined";

export function renderTemplate(text: string, vars: Record<string, string | number | null | undefined>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, k: string) => {
    const v = vars[k];
    return v == null || v === "" ? `[${k.replace(/_/g, " ")}]` : String(v);
  });
}

export async function queueOwnerNotification(
  tx: Queryable,
  { propertyId, kind, subject, body, reservationId, dedupeKey }: { propertyId: string; kind: string; subject: string; body: string; reservationId?: string; dedupeKey: string },
) {
  const s = await tx.query<{ email: string | null }>(`select notification_email as email from public.property_settings where property_id = $1`, [propertyId]);
  await tx.query(
    `insert into public.notifications (property_id, audience, kind, channel, recipient, subject, body, status, reservation_id, dedupe_key)
     values ($1, 'owner', $2, 'email', $3, $4, $5, 'pending', $6, $7) on conflict (dedupe_key) do nothing`,
    [propertyId, kind, s[0]?.email ?? null, subject.slice(0, 200), body.slice(0, 10000), reservationId ?? null, dedupeKey],
  );
}

/** Creates (or refreshes) a guest message draft from a template. Never sends. */
export async function draftGuestMessage(ctx: Ctx, reservationId: string, key: TemplateKey) {
  const rows = await ctx.tx.query<{
    subject: string; body: string; reference: string; checkIn: string; checkOut: string; email: string | null; name: string | null;
    propertyName: string; checkInTime: string | null; checkOutTime: string | null; total: number | null; currency: string;
  }>(
    `select t.subject, t.body, r.reference, r.check_in as "checkIn", r.check_out as "checkOut",
            coalesce(g.email, r.contact->>'email') as email, coalesce(g.full_name, r.contact->>'fullName') as name,
            p.name as "propertyName", to_char(s.check_in_time, 'HH24:MI') as "checkInTime", to_char(s.check_out_time, 'HH24:MI') as "checkOutTime",
            coalesce(r.total_minor, r.quoted_total_minor) as total, r.currency
       from public.reservations r
       join public.properties p on p.id = r.property_id
       join public.property_settings s on s.property_id = r.property_id
       left join public.guests g on g.id = r.guest_id
       join public.message_templates t on t.property_id = r.property_id and t.key = $2
      where r.id = $1 and r.property_id = $3`,
    [reservationId, key, ctx.propertyId],
  );
  const r = rows[0];
  if (!r) return null;
  const { formatMoney } = await import("@/lib/booking/money");
  const { formatLongDate } = await import("@/lib/booking/dates");
  const vars = {
    guest_name: r.name,
    reference: r.reference,
    check_in: formatLongDate(r.checkIn),
    check_out: formatLongDate(r.checkOut),
    check_in_time: r.checkInTime,
    check_out_time: r.checkOutTime,
    property_name: r.propertyName,
    total: r.total != null ? formatMoney(r.total, r.currency) : null,
  };
  const subject = renderTemplate(r.subject, vars);
  const body = renderTemplate(r.body, vars);
  await ctx.tx.query(
    `insert into public.notifications (property_id, audience, kind, channel, recipient, subject, body, status, reservation_id, dedupe_key, created_by)
     values ($1, 'guest', $2, 'email', $3, $4, $5, 'draft', $6, $7, $8)
     on conflict (dedupe_key) do update set subject = excluded.subject, body = excluded.body, recipient = excluded.recipient
       where public.notifications.status = 'draft'`,
    [ctx.propertyId, key, r.email, subject.slice(0, 200), body.slice(0, 10000), reservationId, `guest:${reservationId}:${key}`, actorId(ctx)],
  );
  return { subject, body, recipient: r.email };
}

/** Owner/manager explicitly approves sending a reviewed draft. */
export async function approveDraftForSending(ctx: Ctx, notificationId: string, edits?: { subject?: string; body?: string }) {
  await requireRole(ctx, ["owner", "manager"]);
  const rows = await ctx.tx.query<{ id: string; status: string; recipient: string | null }>(
    `update public.notifications set status = 'pending', subject = coalesce($3, subject), body = coalesce($4, body)
      where id = $1 and property_id = $2 and audience = 'guest' and status in ('draft', 'failed', 'skipped')
      returning id, status, recipient`,
    [notificationId, ctx.propertyId, edits?.subject ?? null, edits?.body ?? null],
  );
  if (!rows[0]) throw new AppError("not_found", "That message is no longer a draft.");
  if (!rows[0].recipient) throw new AppError("invalid", "This guest has no email address on file.");
  await audit(ctx, "message.approve_send", "notification", notificationId);
}

export function emailProviderConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.NOTIFY_FROM_EMAIL);
}

/**
 * Delivers pending notifications. Without a configured provider nothing is sent and rows are
 * marked "skipped" — the dashboard shows them and offers a "send from your email app" fallback.
 */
export async function deliverPending(tx: Queryable, propertyId: string, fetchImpl: typeof fetch = fetch) {
  const pending = await tx.query<{ id: string; recipient: string | null; subject: string; body: string }>(
    `select id, recipient, subject, body from public.notifications where property_id = $1 and status = 'pending' order by created_at limit 20 for update skip locked`,
    [propertyId],
  );
  for (const n of pending) {
    if (!n.recipient) {
      await tx.query(`update public.notifications set status = 'skipped', error = 'No recipient email configured' where id = $1`, [n.id]);
      continue;
    }
    if (!emailProviderConfigured()) {
      await tx.query(`update public.notifications set status = 'skipped', error = 'Email delivery is not configured (RESEND_API_KEY)' where id = $1`, [n.id]);
      continue;
    }
    try {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.NOTIFY_FROM_EMAIL, to: [n.recipient], subject: n.subject, text: n.body }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Email provider responded ${res.status}`);
      await tx.query(`update public.notifications set status = 'sent', sent_at = now(), error = null where id = $1`, [n.id]);
    } catch (e) {
      await tx.query(`update public.notifications set status = 'failed', error = $2 where id = $1`, [n.id, String((e as Error).message).slice(0, 500)]);
    }
  }
}

export const DEFAULT_TEMPLATES: { key: TemplateKey; name: string; subject: string; body: string }[] = [
  {
    key: "inquiry_ack",
    name: "Inquiry acknowledgment",
    subject: "Thank you for your inquiry — {{property_name}}",
    body: "Dear {{guest_name}},\n\nThank you for contacting {{property_name}}. We have received your inquiry and will reply personally with availability and details.\n\nWarm regards,\n{{property_name}}",
  },
  {
    key: "request_received",
    name: "Booking request received",
    subject: "We received your booking request {{reference}}",
    body: "Dear {{guest_name}},\n\nThank you for your request to stay at {{property_name}} from {{check_in}} to {{check_out}} (reference {{reference}}).\n\nThis is a request, not yet a confirmed booking. We will check availability and reply personally.\n\nWarm regards,\n{{property_name}}",
  },
  {
    key: "booking_approved",
    name: "Booking approval",
    subject: "Your stay at {{property_name}} is confirmed — {{reference}}",
    body: "Dear {{guest_name}},\n\nWe are delighted to confirm your stay at {{property_name}} from {{check_in}} to {{check_out}} (reference {{reference}}).\n\nTotal agreed: {{total}}\nCheck-in from {{check_in_time}} · Check-out by {{check_out_time}}\n\nWe look forward to welcoming you.\n\nWarm regards,\n{{property_name}}",
  },
  {
    key: "payment_instructions",
    name: "Payment instructions",
    subject: "Payment details for your stay — {{reference}}",
    body: "Dear {{guest_name}},\n\nYour dates {{check_in}} to {{check_out}} are reserved for you pending payment (reference {{reference}}).\n\nAmount: {{total}}\n[Add bank transfer details and the payment deadline here before sending.]\n\nYour booking is confirmed once we have received and verified the payment.\n\nWarm regards,\n{{property_name}}",
  },
  {
    key: "pre_arrival",
    name: "Pre-arrival information",
    subject: "Preparing for your arrival on {{check_in}}",
    body: "Dear {{guest_name}},\n\nWe look forward to welcoming you on {{check_in}}. Check-in is from {{check_in_time}}.\n\n[Add directions, arrival contact and any house information here before sending.]\n\nWarm regards,\n{{property_name}}",
  },
  {
    key: "welcome",
    name: "Welcome",
    subject: "Welcome to {{property_name}}",
    body: "Dear {{guest_name}},\n\nWelcome to {{property_name}}. We hope you have a wonderful stay.\n\n[Add Wi-Fi, house rules and contact details here before sending.]\n\nWarm regards,\n{{property_name}}",
  },
  {
    key: "checkout_reminder",
    name: "Checkout reminder",
    subject: "Your check-out on {{check_out}}",
    body: "Dear {{guest_name}},\n\nA gentle reminder that check-out is on {{check_out}} by {{check_out_time}}. Thank you for staying with us.\n\nWarm regards,\n{{property_name}}",
  },
  {
    key: "review_request",
    name: "Post-stay review request",
    subject: "Thank you for staying at {{property_name}}",
    body: "Dear {{guest_name}},\n\nThank you for staying with us. If you enjoyed your time at {{property_name}}, we would be grateful for a short review on our Google profile.\n\n[Add the review link here before sending.]\n\nWarm regards,\n{{property_name}}",
  },
  {
    key: "booking_declined",
    name: "Booking declined",
    subject: "Your booking request {{reference}}",
    body: "Dear {{guest_name}},\n\nThank you for your interest in {{property_name}}. Unfortunately we are unable to accept your request for {{check_in}} to {{check_out}}.\n\nWe would be happy to suggest alternative dates.\n\nWarm regards,\n{{property_name}}",
  },
];
