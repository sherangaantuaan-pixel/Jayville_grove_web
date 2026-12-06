import Link from "next/link";
import { load } from "@/server/auth/admin";
import { searchGuests } from "@/server/services/queries";
import { Empty, inputCls, Notice, PageHeader, Table, Td } from "@/components/admin/ui";
import { formatShortDate } from "@/lib/booking/dates";

export const metadata = { title: "Guests" };

export default async function Guests({ searchParams }: { searchParams: Promise<{ q?: string; notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const { data: guests } = await load(["owner", "manager"], (ctx) => searchGuests(ctx, sp.q ?? ""));
  return (
    <>
      <PageHeader title="Guests" description="Everyone who has requested or stayed. Contact details are visible to the owner and managers only." />
      <Notice notice={sp.notice} error={sp.error} />
      <form role="search" className="mb-4 flex max-w-lg gap-2">
        <input name="q" defaultValue={sp.q} aria-label="Search guests" placeholder="Name, email or phone" className={inputCls} />
        <button className="min-h-11 rounded-sm border border-palm/35 px-4 text-sm text-palm">Search</button>
      </form>
      {guests.length ? (
        <Table head={["Guest", "Email", "Phone", "Country", "Completed stays", "Last stay", "Next stay"]}>
          {guests.map((g) => (
            <tr key={g.id} className="hover:bg-white/60">
              <Td><Link href={`/admin/guests/${g.id}`} className="font-medium text-palm underline-offset-4 hover:underline">{g.fullName}</Link></Td>
              <Td>{g.email ?? "—"}</Td>
              <Td className="whitespace-nowrap">{g.phone ?? "—"}</Td>
              <Td>{g.country ?? "—"}</Td>
              <Td>{g.stays}</Td>
              <Td>{g.lastStay ? formatShortDate(g.lastStay) : "—"}</Td>
              <Td>{g.nextStay ? formatShortDate(g.nextStay) : "—"}</Td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>{sp.q ? "No guests match your search." : "Guests appear here when they send a booking request or you add a reservation."}</Empty>
      )}
    </>
  );
}
