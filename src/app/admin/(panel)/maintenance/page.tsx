import { load } from "@/server/auth/admin";
import { listMembers } from "@/server/services/queries";
import { maintenanceCreateAction, maintenanceUpdateAction } from "@/actions/admin";
import { Badge, Card, Empty, Field, inputCls, Notice, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";
import { formatMoney, toDecimalString } from "@/lib/booking/money";
import { todayIn } from "@/lib/booking/dates";

export const metadata = { title: "Maintenance" };

type Item = {
  id: string; title: string; description: string | null; reportedOn: string; dueDate: string | null; priority: string; status: string;
  assignedTo: string | null; assignee: string | null; estimated: number | null; actual: number | null; currency: string; notes: string | null;
};

export default async function Maintenance({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const { sess, data } = await load(["owner", "manager", "staff"], async (ctx, s) => ({
    items: await ctx.tx.query<Item>(
      `select m.id, m.title, m.description, m.reported_on as "reportedOn", m.due_date as "dueDate", m.priority, m.status, m.assigned_to as "assignedTo",
              coalesce(p.full_name, p.email) as assignee, m.estimated_cost_minor as estimated, m.actual_cost_minor as actual, m.currency, m.completion_notes as notes
         from public.maintenance_requests m left join public.profiles p on p.id = m.assigned_to
        where m.property_id = $1 order by case m.status when 'open' then 0 when 'in_progress' then 1 else 2 end,
              case m.priority when 'urgent' then 0 when 'high' then 1 when 'normal' then 2 else 3 end, m.due_date nulls last limit 200`,
      [ctx.propertyId],
    ),
    members: s.role === "staff" ? [] : await listMembers(ctx),
  }));
  const manager = sess.role !== "staff";
  const today = todayIn();
  return (
    <>
      <PageHeader title="Maintenance" description="Problems, repairs and their costs — a simple history for the villa." />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {data.items.length ? (
            data.items.map((m) => (
              <Card key={m.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{m.title}</p>
                    <p className={`text-xs ${m.dueDate && m.dueDate < today && ["open", "in_progress"].includes(m.status) ? "font-medium text-[#9b2c1f]" : "text-muted"}`}>
                      Reported {m.reportedOn}{m.dueDate ? ` · due ${m.dueDate}` : ""} · {m.priority}{m.assignee ? ` · ${m.assignee}` : ""}
                      {m.estimated != null && ` · est. ${formatMoney(m.estimated, m.currency)}`}{m.actual != null && ` · actual ${formatMoney(m.actual, m.currency)}`}
                    </p>
                    {m.description && <p className="mt-1 text-sm text-muted">{m.description}</p>}
                    {m.notes && <p className="mt-1 text-sm"><span className="text-xs text-muted">Notes: </span>{m.notes}</p>}
                  </div>
                  <Badge tone={m.status}>{m.status.replace("_", " ")}</Badge>
                </div>
                {!["done", "cancelled"].includes(m.status) && (
                  <form action={maintenanceUpdateAction} className="mt-3 grid grid-cols-2 gap-2 border-t border-palm/10 pt-3 md:grid-cols-4 md:items-end">
                    <input type="hidden" name="id" value={m.id} />
                    <Field label="Status" name={`st-${m.id}`}><select id={`st-${m.id}`} name="status" defaultValue={m.status} className={inputCls}><option value="open">Open</option><option value="in_progress">In progress</option><option value="done">Done</option>{manager && <option value="cancelled">Cancelled</option>}</select></Field>
                    {manager && <Field label="Actual cost" name={`ac-${m.id}`}><input id={`ac-${m.id}`} name="actualCost" inputMode="decimal" defaultValue={m.actual != null ? toDecimalString(m.actual) : ""} className={inputCls} /></Field>}
                    {manager && (
                      <Field label="Assigned" name={`as-${m.id}`}>
                        <select id={`as-${m.id}`} name="assignedTo" defaultValue={m.assignedTo ?? ""} className={inputCls}><option value="">Unassigned</option>{data.members.map((p) => <option key={p.userId} value={p.userId}>{p.fullName ?? p.email}</option>)}</select>
                      </Field>
                    )}
                    <div className="col-span-2 md:col-span-4"><Field label="Completion notes" name={`cn-${m.id}`}><input id={`cn-${m.id}`} name="completionNotes" className={inputCls} /></Field></div>
                    <SubmitButton variant="outline">Update</SubmitButton>
                  </form>
                )}
              </Card>
            ))
          ) : (
            <Empty>No maintenance requests yet.</Empty>
          )}
        </div>
        {manager && (
          <Card title="Report a problem">
            <form action={maintenanceCreateAction} className="space-y-2">
              <Field label="What needs attention?" name="title"><input id="title" name="title" required className={inputCls} placeholder="e.g. Pool pump noisy" /></Field>
              <Field label="Details" name="description"><textarea id="description" name="description" rows={3} className={inputCls} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Reported" name="reportedOn"><input id="reportedOn" type="date" name="reportedOn" defaultValue={today} required className={inputCls} /></Field>
                <Field label="Due" name="dueDate"><input id="dueDate" type="date" name="dueDate" className={inputCls} /></Field>
                <Field label="Priority" name="priority"><select id="priority" name="priority" defaultValue="normal" className={inputCls}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></Field>
                <Field label="Estimated cost" name="estimatedCost"><input id="estimatedCost" name="estimatedCost" inputMode="decimal" className={inputCls} /></Field>
              </div>
              <Field label="Assign to" name="assignedTo"><select id="assignedTo" name="assignedTo" className={inputCls}><option value="">Unassigned</option>{data.members.map((p) => <option key={p.userId} value={p.userId}>{p.fullName ?? p.email}</option>)}</select></Field>
              <SubmitButton>Log request</SubmitButton>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
