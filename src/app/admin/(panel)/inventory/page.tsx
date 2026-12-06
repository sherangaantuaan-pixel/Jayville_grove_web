import { load } from "@/server/auth/admin";
import { inventoryAction, inventoryAdjustAction } from "@/actions/admin";
import { Badge, Card, Empty, Field, inputCls, Notice, PageHeader, Table, Td } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/client";

export const metadata = { title: "Inventory" };

const CATEGORIES = ["toiletries", "cleaning", "linen", "towels", "kitchen", "pool", "other"] as const;

export default async function Inventory({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const sp = await searchParams;
  const { sess, data: items } = await load(["owner", "manager", "staff"], (ctx) =>
    ctx.tx.query<{ id: string; name: string; category: string; unitLabel: string; quantity: string; reorderLevel: string; notes: string | null }>(
      `select id, name, category, unit_label as "unitLabel", quantity, reorder_level as "reorderLevel", notes from public.inventory_items where property_id = $1 order by category, name`,
      [ctx.propertyId],
    ),
  );
  const manager = sess.role !== "staff";
  return (
    <>
      <PageHeader title="Inventory" description="Consumables and replacement supplies. Items at or below their reorder level are flagged." />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {items.length ? (
            <Table head={manager ? ["Item", "Category", "In stock", "Reorder at", "Adjust"] : ["Item", "Category", "In stock", "Reorder at"]}>
              {items.map((i) => {
                const low = Number(i.quantity) <= Number(i.reorderLevel) && Number(i.reorderLevel) > 0;
                return (
                  <tr key={i.id}>
                    <Td>{i.name}{i.notes && <span className="block text-xs text-muted">{i.notes}</span>}</Td>
                    <Td className="capitalize">{i.category}</Td>
                    <Td className="whitespace-nowrap">{Number(i.quantity)} {i.unitLabel} {low && <Badge tone="failed">Restock</Badge>}</Td>
                    <Td>{Number(i.reorderLevel)}</Td>
                    {manager && (
                      <Td>
                        <div className="flex gap-1">
                          {[-1, 1, 5].map((d) => (
                            <form key={d} action={inventoryAdjustAction}>
                              <input type="hidden" name="id" value={i.id} /><input type="hidden" name="delta" value={d} />
                              <button className="min-h-10 min-w-10 rounded-sm border border-palm/25 px-2 text-sm text-palm" aria-label={`${d > 0 ? "Add" : "Remove"} ${Math.abs(d)} ${i.name}`}>{d > 0 ? `+${d}` : d}</button>
                            </form>
                          ))}
                        </div>
                      </Td>
                    )}
                  </tr>
                );
              })}
            </Table>
          ) : (
            <Empty>No items yet. Add the supplies you want to keep track of.</Empty>
          )}
        </div>
        {manager && (
          <Card title="Add item">
            <form action={inventoryAction} className="space-y-2">
              <Field label="Name" name="name"><input id="name" name="name" required className={inputCls} placeholder="e.g. Bath towels" /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Category" name="category"><select id="category" name="category" className={inputCls}>{CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}</select></Field>
                <Field label="Unit" name="unitLabel"><input id="unitLabel" name="unitLabel" defaultValue="units" className={inputCls} /></Field>
                <Field label="In stock" name="quantity"><input id="quantity" name="quantity" inputMode="decimal" defaultValue="0" className={inputCls} /></Field>
                <Field label="Reorder at" name="reorderLevel"><input id="reorderLevel" name="reorderLevel" inputMode="decimal" defaultValue="0" className={inputCls} /></Field>
              </div>
              <Field label="Notes" name="notes"><input id="notes" name="notes" className={inputCls} /></Field>
              <SubmitButton>Save item</SubmitButton>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
