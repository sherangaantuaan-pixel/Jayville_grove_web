import { load } from "@/server/auth/admin";
import { listMembers } from "@/server/services/queries";
import { authProvider } from "@/server/auth/session";
import { inviteAction, memberRoleAction } from "@/actions/admin";
import { Badge, Card, Field, inputCls, Notice, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";

export const metadata = { title: "Staff & access" };

const ROLE_HELP = {
  owner: "Everything, including rates, channel links, finance and team access.",
  manager: "Reservations, guests, payments, expenses, housekeeping and reports. Cannot change rates, channel links or team.",
  staff: "Only the cleaning and maintenance tasks assigned to them. No guest, booking or financial data.",
};

export default async function Team({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const { sess, data: members } = await load(["owner", "manager"], (ctx) => listMembers(ctx));
  const owner = sess.role === "owner";
  return (
    <>
      <PageHeader title="Staff & access" description="Access is by invitation only — there is no public sign-up." />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Team" className="lg:col-span-2">
          <ul className="divide-y divide-palm/8 text-sm">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  <span className="font-medium">{m.fullName ?? m.email}</span> <span className="text-muted">{m.fullName ? `· ${m.email}` : ""}</span>{" "}
                  <Badge tone={m.active ? "active" : "draft"}>{m.active ? m.role : "deactivated"}</Badge>
                </span>
                {owner && m.userId !== sess.user.id && (
                  <form action={memberRoleAction} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={m.id} />
                    <select name="role" defaultValue={m.active ? m.role : "deactivate"} aria-label={`Access for ${m.email}`} className={`${inputCls} w-40`}>
                      <option value="owner">Owner</option>
                      <option value="manager">Manager</option>
                      <option value="staff">Staff</option>
                      <option value="deactivate">No access</option>
                    </select>
                    <SubmitButton variant="outline" confirm="Change this person's access?">Save</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-palm/10 pt-3 text-xs text-muted">
            {Object.entries(ROLE_HELP).map(([k, v]) => <div key={k}><dt className="inline font-medium capitalize text-ink">{k}: </dt><dd className="inline">{v}</dd></div>)}
          </dl>
        </Card>
        {owner && (
          <Card title="Invite someone">
            <form action={inviteAction} className="space-y-2">
              <Field label="Email" name="email"><input id="email" type="email" name="email" required className={inputCls} /></Field>
              <Field label="Name" name="fullName"><input id="fullName" name="fullName" className={inputCls} /></Field>
              <Field label="Role" name="role"><select id="role" name="role" defaultValue="staff" className={inputCls}><option value="staff">Staff</option><option value="manager">Manager</option><option value="owner">Owner</option></select></Field>
              <SubmitButton>Send invitation</SubmitButton>
            </form>
            <p className="mt-2 text-xs text-muted">
              {authProvider() === "supabase" ? "They receive an email link to choose a password." : "Development mode: a local login is created with the development password."}
            </p>
          </Card>
        )}
      </div>
    </>
  );
}
