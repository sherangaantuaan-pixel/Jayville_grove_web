import { isISODate } from "@/lib/booking/dates";
import { actorId, AppError, audit, requireRole, type Ctx, type Role } from "./context";
import type { TemplateKey } from "./notifications";

// ── Pricing rules ────────────────────────────────────────────────────────────
export type PricingRuleRow = {
  id: string;
  name: string;
  kind: "rate" | "length_discount";
  startDate: string | null;
  endDate: string | null;
  nightlyRateMinor: number | null;
  weekendRateMinor: number | null;
  minNights: number | null;
  discountBp: number | null;
  priority: number;
  active: boolean;
};

export async function listPricingRules(ctx: Ctx) {
  await requireRole(ctx, ["owner", "manager"]);
  return ctx.tx.query<PricingRuleRow>(
    `select id, name, kind, start_date as "startDate", end_date as "endDate", nightly_rate_minor as "nightlyRateMinor", weekend_rate_minor as "weekendRateMinor",
            min_nights as "minNights", discount_bp as "discountBp", priority, active
       from public.pricing_rules where property_id = $1 order by kind, start_date nulls last, min_nights`,
    [ctx.propertyId],
  );
}

export async function addRateRule(ctx: Ctx, r: { name: string; startDate: string; endDate: string; nightlyRateMinor: number; weekendRateMinor: number | null; minNights: number | null; priority: number }) {
  await requireRole(ctx, ["owner"]);
  if (!isISODate(r.startDate) || !isISODate(r.endDate) || r.endDate <= r.startDate) throw new AppError("invalid", "The season must end after it starts.");
  const rows = await ctx.tx.query<{ id: string }>(
    `insert into public.pricing_rules (property_id, name, kind, start_date, end_date, nightly_rate_minor, weekend_rate_minor, min_nights, priority)
     values ($1,$2,'rate',$3,$4,$5,$6,$7,$8) returning id`,
    [ctx.propertyId, r.name.trim(), r.startDate, r.endDate, r.nightlyRateMinor, r.weekendRateMinor, r.minNights, r.priority],
  );
  await audit(ctx, "pricing.rule_add", "pricing_rule", rows[0].id, { kind: "rate" });
}

export async function addDiscountRule(ctx: Ctx, r: { name: string; minNights: number; discountBp: number }) {
  await requireRole(ctx, ["owner"]);
  const rows = await ctx.tx.query<{ id: string }>(
    `insert into public.pricing_rules (property_id, name, kind, min_nights, discount_bp) values ($1,$2,'length_discount',$3,$4) returning id`,
    [ctx.propertyId, r.name.trim(), r.minNights, r.discountBp],
  );
  await audit(ctx, "pricing.rule_add", "pricing_rule", rows[0].id, { kind: "length_discount" });
}

export async function setPricingRuleActive(ctx: Ctx, id: string, active: boolean) {
  await requireRole(ctx, ["owner"]);
  await ctx.tx.query(`update public.pricing_rules set active = $3 where id = $1 and property_id = $2`, [id, ctx.propertyId, active]);
  await audit(ctx, active ? "pricing.rule_enable" : "pricing.rule_disable", "pricing_rule", id);
}

export async function deletePricingRule(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner"]);
  await ctx.tx.query(`delete from public.pricing_rules where id = $1 and property_id = $2`, [id, ctx.propertyId]);
  await audit(ctx, "pricing.rule_delete", "pricing_rule", id);
}

// ── Message templates ───────────────────────────────────────────────────────
export async function listTemplates(ctx: Ctx) {
  await requireRole(ctx, ["owner", "manager"]);
  return ctx.tx.query<{ id: string; key: TemplateKey; name: string; subject: string; body: string }>(
    `select id, key, name, subject, body from public.message_templates where property_id = $1 order by name`,
    [ctx.propertyId],
  );
}

export async function updateTemplate(ctx: Ctx, id: string, subject: string, body: string) {
  await requireRole(ctx, ["owner", "manager"]);
  if (!subject.trim() || !body.trim()) throw new AppError("invalid", "Subject and message are required.");
  await ctx.tx.query(`update public.message_templates set subject = $3, body = $4, updated_at = now() where id = $1 and property_id = $2`, [
    id, ctx.propertyId, subject.trim().slice(0, 200), body.trim().slice(0, 8000),
  ]);
  await audit(ctx, "template.update", "message_template", id);
}

/** Owner sent a draft from their own email/WhatsApp — record it as sent (honest status). */
export async function markMessageSent(ctx: Ctx, id: string) {
  await requireRole(ctx, ["owner", "manager"]);
  const rows = await ctx.tx.query<{ id: string }>(
    `update public.notifications set status = 'sent', sent_at = now(), error = 'Sent manually by staff' where id = $1 and property_id = $2 and audience = 'guest' and status <> 'sent' returning id`,
    [id, ctx.propertyId],
  );
  if (!rows[0]) throw new AppError("not_found", "Message not found.");
  await audit(ctx, "message.mark_sent", "notification", id);
}

// ── Team & access ────────────────────────────────────────────────────────────
export async function addMember(ctx: Ctx, userId: string, email: string, fullName: string | null, role: Role) {
  await requireRole(ctx, ["owner"]);
  await ctx.tx.query(`insert into public.profiles (id, email, full_name) values ($1,$2,$3) on conflict (id) do update set full_name = coalesce(excluded.full_name, public.profiles.full_name)`, [
    userId, email.toLowerCase(), fullName,
  ]);
  await ctx.tx.query(
    `insert into public.memberships (property_id, user_id, role, active) values ($1,$2,$3,true)
     on conflict (property_id, user_id) do update set role = excluded.role, active = true`,
    [ctx.propertyId, userId, role],
  );
  await audit(ctx, "team.invite", "membership", userId, { role });
}

export async function changeMemberRole(ctx: Ctx, membershipId: string, role: Role | "deactivate") {
  await requireRole(ctx, ["owner"]);
  const m = (await ctx.tx.query<{ userId: string; role: Role }>(`select user_id as "userId", role from public.memberships where id = $1 and property_id = $2`, [membershipId, ctx.propertyId]))[0];
  if (!m) throw new AppError("not_found", "Team member not found.");
  if (m.userId === actorId(ctx)) throw new AppError("invalid", "You cannot change your own access.");
  if (m.role === "owner") {
    const owners = await ctx.tx.query(`select 1 from public.memberships where property_id = $1 and role = 'owner' and active and id <> $2`, [ctx.propertyId, membershipId]);
    if (!owners.length) throw new AppError("invalid", "The property must keep at least one owner.");
  }
  if (role === "deactivate") await ctx.tx.query(`update public.memberships set active = false where id = $1`, [membershipId]);
  else await ctx.tx.query(`update public.memberships set role = $2, active = true where id = $1`, [membershipId, role]);
  await audit(ctx, role === "deactivate" ? "team.deactivate" : "team.role_change", "membership", membershipId, { role });
}
