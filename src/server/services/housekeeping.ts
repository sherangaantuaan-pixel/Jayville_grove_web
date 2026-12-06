import { addDays, isISODate, todayIn } from "@/lib/booking/dates";
import { actorId, AppError, audit, requireRole, roleOf, type Ctx } from "./context";

export const DEFAULT_TURNOVER_CHECKLIST = [
  "Bedrooms cleaned",
  "Bathrooms cleaned",
  "Bedsheets changed",
  "Towels checked and replaced",
  "Kitchen cleaned",
  "Swimming pool checked",
  "General inspection",
  "Property ready for arrival",
];

export const DEFAULT_PRE_ARRIVAL_CHECKLIST = ["Air-conditioning tested", "Welcome supplies stocked", "Pool clean and clear", "Outdoor areas tidy", "Final walkthrough"];

const checklist = (items: string[]) => JSON.stringify(items.map((label) => ({ label, done: false })));

/**
 * Automation (idempotent): for every date-holding reservation keep exactly one pre-arrival task
 * (due the day before arrival) and one turnover clean (due on the checkout day).
 * Re-running after a date change only moves due dates of tasks that are not finished.
 */
export async function syncAutoTasks(ctx: Ctx, reservationId: string) {
  const rows = await ctx.tx.query<{ reference: string; checkIn: string; checkOut: string; tz: string }>(
    `select r.reference, r.check_in as "checkIn", r.check_out as "checkOut", p.timezone as tz
       from public.reservations r join public.properties p on p.id = r.property_id where r.id = $1 and r.property_id = $2`,
    [reservationId, ctx.propertyId],
  );
  const r = rows[0];
  if (!r) return;
  const today = todayIn(r.tz);
  const preDue = addDays(r.checkIn, -1) < today ? today : addDays(r.checkIn, -1);
  const tasks = [
    { kind: "pre_arrival", title: `Prepare villa for arrival · ${r.reference}`, due: preDue, list: DEFAULT_PRE_ARRIVAL_CHECKLIST, priority: "normal" },
    { kind: "turnover", title: `Turnover clean after checkout · ${r.reference}`, due: r.checkOut, list: DEFAULT_TURNOVER_CHECKLIST, priority: "high" },
  ];
  for (const t of tasks) {
    await ctx.tx.query(
      `insert into public.housekeeping_tasks (property_id, reservation_id, kind, title, due_date, priority, checklist, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (reservation_id, kind) where reservation_id is not null and kind in ('turnover','pre_arrival')
       do update set due_date = excluded.due_date, title = excluded.title,
                     status = case when public.housekeeping_tasks.status = 'cancelled' then 'open' else public.housekeeping_tasks.status end,
                     updated_at = now()
       where public.housekeeping_tasks.status <> 'done'`,
      [ctx.propertyId, reservationId, t.kind, t.title, t.due, t.priority, checklist(t.list), actorId(ctx)],
    );
  }
}

export async function cancelAutoTasks(ctx: Ctx, reservationId: string) {
  await ctx.tx.query(
    `update public.housekeeping_tasks set status = 'cancelled', updated_at = now()
      where reservation_id = $1 and property_id = $2 and kind in ('turnover','pre_arrival') and status in ('open','in_progress')`,
    [reservationId, ctx.propertyId],
  );
}

export type ChecklistItem = { label: string; done: boolean };
export type HousekeepingTask = {
  id: string;
  kind: string;
  title: string;
  dueDate: string;
  priority: string;
  status: string;
  assignedTo: string | null;
  assigneeName: string | null;
  checklist: ChecklistItem[];
  notes: string | null;
  reservationId: string | null;
  reference: string | null;
};

/** Staff automatically see only their own tasks (Row Level Security + this filter). */
export async function listHousekeeping(ctx: Ctx, { status = "active" }: { status?: "active" | "done" | "all" } = {}) {
  const role = await requireRole(ctx, ["owner", "manager", "staff"]);
  const statusSql = status === "active" ? `and t.status in ('open','in_progress')` : status === "done" ? `and t.status = 'done'` : "";
  return ctx.tx.query<HousekeepingTask>(
    `select t.id, t.kind, t.title, t.due_date as "dueDate", t.priority, t.status, t.assigned_to as "assignedTo",
            coalesce(pr.full_name, pr.email) as "assigneeName", t.checklist, t.notes, t.reservation_id as "reservationId",
            ${role === "staff" ? "null" : "r.reference"} as reference
       from public.housekeeping_tasks t
       left join public.profiles pr on pr.id = t.assigned_to
       ${role === "staff" ? "" : "left join public.reservations r on r.id = t.reservation_id"}
      where t.property_id = $1 ${statusSql} ${role === "staff" ? "and t.assigned_to = $2" : "and $2::uuid is not null"}
      order by t.due_date, case t.priority when 'high' then 0 when 'normal' then 1 else 2 end`,
    [ctx.propertyId, actorId(ctx) ?? "00000000-0000-0000-0000-000000000000"],
  );
}

export async function createHousekeepingTask(ctx: Ctx, input: { title: string; kind: string; dueDate: string; priority: string; assignedTo?: string | null; checklistItems?: string[]; notes?: string | null }) {
  await requireRole(ctx, ["owner", "manager"]);
  if (!isISODate(input.dueDate)) throw new AppError("invalid", "Please choose a due date.");
  const items = (input.checklistItems?.length ? input.checklistItems : DEFAULT_TURNOVER_CHECKLIST).map((s) => s.trim()).filter(Boolean).slice(0, 40);
  const rows = await ctx.tx.query<{ id: string }>(
    `insert into public.housekeeping_tasks (property_id, kind, title, due_date, priority, assigned_to, checklist, notes, created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [ctx.propertyId, input.kind, input.title.trim(), input.dueDate, input.priority, input.assignedTo || null, checklist(items), input.notes?.trim() || null, actorId(ctx)],
  );
  await audit(ctx, "housekeeping.create", "housekeeping_task", rows[0].id, { kind: input.kind });
  return rows[0].id;
}

export async function assignHousekeeping(ctx: Ctx, id: string, userId: string | null) {
  await requireRole(ctx, ["owner", "manager"]);
  if (userId) {
    const m = await ctx.tx.query(`select 1 from public.memberships where property_id = $1 and user_id = $2 and active`, [ctx.propertyId, userId]);
    if (!m.length) throw new AppError("invalid", "That person is not a member of this property.");
  }
  await ctx.tx.query(`update public.housekeeping_tasks set assigned_to = $3, updated_at = now() where id = $1 and property_id = $2`, [id, ctx.propertyId, userId]);
  await audit(ctx, "housekeeping.assign", "housekeeping_task", id, { assigned: Boolean(userId) });
}

export async function updateHousekeepingProgress(ctx: Ctx, id: string, patch: { checklistIndex?: number; done?: boolean; status?: "open" | "in_progress" | "done" | "cancelled" }) {
  const role = await requireRole(ctx, ["owner", "manager", "staff"]);
  const rows = await ctx.tx.query<{ checklist: ChecklistItem[]; status: string; assignedTo: string | null }>(
    `select checklist, status, assigned_to as "assignedTo" from public.housekeeping_tasks where id = $1 and property_id = $2 for update`,
    [id, ctx.propertyId],
  );
  const t = rows[0];
  if (!t) throw new AppError("not_found", "Task not found.");
  if (role === "staff" && t.assignedTo !== actorId(ctx)) throw new AppError("forbidden", "This task is not assigned to you.");
  if (role === "staff" && patch.status === "cancelled") throw new AppError("forbidden", "Only a manager can cancel tasks.");
  const list = [...t.checklist];
  if (patch.checklistIndex != null && list[patch.checklistIndex]) list[patch.checklistIndex] = { ...list[patch.checklistIndex], done: Boolean(patch.done) };
  const status = patch.status ?? (t.status === "open" && list.some((i) => i.done) ? "in_progress" : t.status);
  await ctx.tx.query(
    `update public.housekeeping_tasks set checklist = $3, status = $4, updated_at = now(),
            completed_at = case when $4 = 'done' then now() else null end, completed_by = case when $4 = 'done' then $5::uuid else null end
      where id = $1 and property_id = $2`,
    [id, ctx.propertyId, JSON.stringify(list), status, actorId(ctx)],
  );
  if (patch.status) await audit(ctx, `housekeeping.${patch.status}`, "housekeeping_task", id);
}

// ── Maintenance ──────────────────────────────────────────────────────────────
export type MaintenanceInput = {
  title: string;
  description?: string | null;
  reportedOn: string;
  dueDate?: string | null;
  priority: "low" | "normal" | "high" | "urgent";
  assignedTo?: string | null;
  estimatedCostMinor?: number | null;
};

export async function createMaintenance(ctx: Ctx, input: MaintenanceInput) {
  await requireRole(ctx, ["owner", "manager"]);
  const rows = await ctx.tx.query<{ id: string }>(
    `insert into public.maintenance_requests (property_id, title, description, reported_on, due_date, priority, assigned_to, estimated_cost_minor, created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [ctx.propertyId, input.title.trim(), input.description?.trim() || null, input.reportedOn, input.dueDate || null, input.priority, input.assignedTo || null, input.estimatedCostMinor ?? null, actorId(ctx)],
  );
  await audit(ctx, "maintenance.create", "maintenance_request", rows[0].id, { priority: input.priority });
  return rows[0].id;
}

export async function updateMaintenance(
  ctx: Ctx,
  id: string,
  patch: { status?: "open" | "in_progress" | "done" | "cancelled"; actualCostMinor?: number | null; completionNotes?: string | null; assignedTo?: string | null },
) {
  const role = await requireRole(ctx, ["owner", "manager", "staff"]);
  if (role === "staff" && (patch.assignedTo !== undefined || patch.actualCostMinor !== undefined || patch.status === "cancelled"))
    throw new AppError("forbidden", "Only a manager can change assignment, costs or cancel requests.");
  const rows = await ctx.tx.query<{ id: string }>(
    `update public.maintenance_requests set
        status = coalesce($3, status),
        actual_cost_minor = case when $4::boolean then $5 else actual_cost_minor end,
        completion_notes = coalesce($6, completion_notes),
        assigned_to = case when $7::boolean then $8::uuid else assigned_to end,
        completed_at = case when $3 = 'done' then now() when $3 is not null then null else completed_at end,
        updated_at = now()
      where id = $1 and property_id = $2 ${role === "staff" ? "and assigned_to = $9" : "and $9::uuid is not null"} returning id`,
    [
      id, ctx.propertyId, patch.status ?? null, patch.actualCostMinor !== undefined, patch.actualCostMinor ?? null, patch.completionNotes?.trim() || null,
      patch.assignedTo !== undefined, patch.assignedTo || null, actorId(ctx) ?? "00000000-0000-0000-0000-000000000000",
    ],
  );
  if (!rows[0]) throw new AppError("not_found", "Maintenance request not found.");
  await audit(ctx, "maintenance.update", "maintenance_request", id, { status: patch.status ?? null });
}

// ── Inventory ────────────────────────────────────────────────────────────────
export async function upsertInventoryItem(ctx: Ctx, input: { id?: string; name: string; category: string; unitLabel: string; quantity: string; reorderLevel: string; notes?: string | null }) {
  await requireRole(ctx, ["owner", "manager"]);
  const q = Number(input.quantity);
  const rl = Number(input.reorderLevel);
  if (!Number.isFinite(q) || q < 0 || !Number.isFinite(rl) || rl < 0) throw new AppError("invalid", "Quantities must be zero or more.");
  const rows = input.id
    ? await ctx.tx.query<{ id: string }>(
        `update public.inventory_items set name=$3, category=$4, unit_label=$5, quantity=$6, reorder_level=$7, notes=$8, updated_at=now() where id=$1 and property_id=$2 returning id`,
        [input.id, ctx.propertyId, input.name.trim(), input.category, input.unitLabel.trim() || "units", q.toFixed(2), rl.toFixed(2), input.notes?.trim() || null],
      )
    : await ctx.tx.query<{ id: string }>(
        `insert into public.inventory_items (property_id, name, category, unit_label, quantity, reorder_level, notes) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [ctx.propertyId, input.name.trim(), input.category, input.unitLabel.trim() || "units", q.toFixed(2), rl.toFixed(2), input.notes?.trim() || null],
      );
  if (!rows[0]) throw new AppError("not_found", "Item not found.");
  await audit(ctx, input.id ? "inventory.update" : "inventory.create", "inventory_item", rows[0].id);
  return rows[0].id;
}

export async function adjustInventory(ctx: Ctx, id: string, delta: number) {
  const role = await roleOf(ctx);
  if (!role) throw new AppError("forbidden", "You do not have permission to do this.");
  await requireRole(ctx, ["owner", "manager"]);
  const rows = await ctx.tx.query<{ id: string }>(
    `update public.inventory_items set quantity = greatest(0, quantity + $3), updated_at = now() where id = $1 and property_id = $2 returning id`,
    [id, ctx.propertyId, delta],
  );
  if (!rows[0]) throw new AppError("not_found", "Item not found.");
}
