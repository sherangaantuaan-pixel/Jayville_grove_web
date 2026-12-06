import Link from "next/link";
import { load } from "@/server/auth/admin";
import { listHousekeeping, DEFAULT_TURNOVER_CHECKLIST } from "@/server/services/housekeeping";
import { listMembers } from "@/server/services/queries";
import { housekeepingAssignAction, housekeepingCreateAction, housekeepingProgressAction } from "@/actions/admin";
import { Badge, Card, Empty, Field, inputCls, Notice, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";
import { formatLongDate, todayIn } from "@/lib/booking/dates";

export const metadata = { title: "Housekeeping" };

export default async function Housekeeping({ searchParams }: { searchParams: Promise<{ show?: string; notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const show = sp.show === "done" ? "done" : "active";
  const { sess, data } = await load(["owner", "manager", "staff"], async (ctx, s) => ({
    tasks: await listHousekeeping(ctx, { status: show }),
    members: s.role === "staff" ? [] : await listMembers(ctx),
  }));
  const manager = sess.role !== "staff";
  const today = todayIn();
  const back = `/admin/housekeeping${show === "done" ? "?show=done" : ""}`;
  return (
    <>
      <PageHeader
        title={manager ? "Housekeeping" : "My cleaning tasks"}
        description={manager ? "Turnover cleans and pre-arrival checks are created automatically when a booking is confirmed." : "Tick each item as you go, then mark the task done."}
        actions={
          <div className="flex gap-1">
            <Link href="/admin/housekeeping" className={`min-h-10 rounded-sm px-3 py-2 text-sm ${show === "active" ? "bg-palm text-ivory" : "border border-palm/25 text-palm"}`}>To do</Link>
            <Link href="/admin/housekeeping?show=done" className={`min-h-10 rounded-sm px-3 py-2 text-sm ${show === "done" ? "bg-palm text-ivory" : "border border-palm/25 text-palm"}`}>Completed</Link>
          </div>
        }
      />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {data.tasks.length ? (
            data.tasks.map((t) => {
              const done = t.checklist.filter((c) => c.done).length;
              const overdue = t.status !== "done" && t.dueDate < today;
              return (
                <Card key={t.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{t.title}</p>
                      <p className={`text-xs ${overdue ? "font-medium text-[#9b2c1f]" : "text-muted"}`}>
                        Due {formatLongDate(t.dueDate)}{overdue ? " · overdue" : ""} · {t.priority} priority · {done}/{t.checklist.length} done
                        {t.reference && t.reservationId && manager && <> · <Link href={`/admin/reservations/${t.reservationId}`} className="underline">{t.reference}</Link></>}
                      </p>
                      {t.assigneeName && <p className="text-xs text-muted">Assigned to {t.assigneeName}</p>}
                    </div>
                    <Badge tone={t.status}>{t.status.replace("_", " ")}</Badge>
                  </div>
                  <ul className="mt-3 grid gap-1 sm:grid-cols-2">
                    {t.checklist.map((c, i) => (
                      <li key={i}>
                        <form action={housekeepingProgressAction}>
                          <input type="hidden" name="id" value={t.id} /><input type="hidden" name="index" value={i} /><input type="hidden" name="done" value={c.done ? "0" : "1"} /><input type="hidden" name="back" value={back} />
                          <button disabled={t.status === "done" || t.status === "cancelled"} className="flex min-h-11 w-full items-center gap-3 rounded-sm px-2 text-left text-sm hover:bg-sand/50 disabled:opacity-70" aria-pressed={c.done}>
                            <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center border ${c.done ? "border-palm bg-palm text-ivory" : "border-palm/40"}`}>{c.done ? "✓" : ""}</span>
                            <span className={c.done ? "text-muted line-through" : ""}>{c.label}</span>
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                  {t.status !== "done" && t.status !== "cancelled" && (
                    <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-palm/10 pt-3">
                      <form action={housekeepingProgressAction}>
                        <input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value="done" /><input type="hidden" name="back" value={back} />
                        <SubmitButton confirm={done < t.checklist.length ? "Not every item is ticked. Mark the task done anyway?" : undefined}>Mark done</SubmitButton>
                      </form>
                      {manager && (
                        <>
                          <form action={housekeepingAssignAction} className="flex items-end gap-2">
                            <input type="hidden" name="id" value={t.id} /><input type="hidden" name="back" value={back} />
                            <select name="assignedTo" defaultValue={t.assignedTo ?? ""} aria-label="Assign to" className={`${inputCls} w-48`}>
                              <option value="">Unassigned</option>
                              {data.members.filter((m) => m.active).map((m) => <option key={m.userId} value={m.userId}>{m.fullName ?? m.email}</option>)}
                            </select>
                            <SubmitButton variant="outline">Assign</SubmitButton>
                          </form>
                          <form action={housekeepingProgressAction}>
                            <input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value="cancelled" /><input type="hidden" name="back" value={back} />
                            <SubmitButton variant="ghost" confirm="Cancel this task?">Cancel task</SubmitButton>
                          </form>
                        </>
                      )}
                    </div>
                  )}
                </Card>
              );
            })
          ) : (
            <Empty>{show === "done" ? "No completed tasks yet." : manager ? "Nothing to clean right now. Tasks appear when bookings are confirmed." : "No tasks assigned to you right now."}</Empty>
          )}
        </div>
        {manager && (
          <Card title="New task">
            <form action={housekeepingCreateAction} className="space-y-2">
              <Field label="Title" name="title"><input id="title" name="title" required className={inputCls} placeholder="e.g. Deep clean before festive season" /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Type" name="kind"><select id="kind" name="kind" className={inputCls}><option value="deep_clean">Deep clean</option><option value="turnover">Turnover</option><option value="other">Other</option></select></Field>
                <Field label="Priority" name="priority"><select id="priority" name="priority" defaultValue="normal" className={inputCls}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></Field>
              </div>
              <Field label="Due" name="dueDate"><input id="dueDate" type="date" name="dueDate" defaultValue={today} required className={inputCls} /></Field>
              <Field label="Assign to" name="assignedTo">
                <select id="assignedTo" name="assignedTo" className={inputCls}><option value="">Unassigned</option>{data.members.filter((m) => m.active).map((m) => <option key={m.userId} value={m.userId}>{m.fullName ?? m.email}</option>)}</select>
              </Field>
              <Field label="Checklist (one item per line)" name="checklist"><textarea id="checklist" name="checklist" rows={7} defaultValue={DEFAULT_TURNOVER_CHECKLIST.join("\n")} className={inputCls} /></Field>
              <SubmitButton>Create task</SubmitButton>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
