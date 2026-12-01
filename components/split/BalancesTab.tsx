"use client";

import { useMemo, useState } from "react";
import { ArrowRight, HandCoins, Scale, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, errorMessage } from "@/lib/api";
import { netBalances, pairwiseDebts, simplifyDebts, spendingTotals, type Debt } from "@/lib/split/math";
import { cn } from "@/lib/utils";
import type { RoomCtx } from "@/components/split/room-context";
import { RecordPaymentDialog } from "@/components/split/RecordPaymentDialog";
import { Avatar } from "@/components/Avatar";
import { EmptyState } from "@/components/States";
import { Button, IconButton } from "@/components/ui/button";
import { SegmentedButton } from "@/components/ui/segmented-button";

const dateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

export function BalancesTab({ ctx }: { ctx: RoomCtx }) {
  const { transactions, payments, me, fmt, member, members, roomId } = ctx;
  const [view, setView] = useState<"pairs" | "simple">("pairs");
  const [payFrom, setPayFrom] = useState<Debt | null>(null);

  const net = useMemo(() => netBalances(transactions, payments), [transactions, payments]);
  const debts = useMemo(
    () => (view === "pairs" ? pairwiseDebts(transactions, payments) : simplifyDebts(net)),
    [view, transactions, payments, net],
  );
  const totals = useMemo(() => spendingTotals(transactions), [transactions]);
  const myNet = net.get(me) ?? 0;
  const totalSpent = transactions.reduce((a, t) => a + t.amount, 0);

  async function deletePayment(id: string) {
    try {
      await apiDelete(`/api/split/${roomId}/payments/${id}`);
      toast("Payment deleted");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  if (transactions.length === 0) {
    return (
      <EmptyState icon={Scale} title="Nothing to settle">
        Balances appear here once someone adds an expense.
      </EmptyState>
    );
  }

  const name = (uid: string) => (uid === me ? "You" : member(uid).displayName);

  return (
    <div className="flex flex-col gap-6 px-4 pb-12 pt-4">
      {/* My position */}
      <section
        className={cn(
          "flex items-center gap-4 rounded-lg p-4",
          myNet > 0 && "bg-primary-container text-on-primary-container",
          myNet < 0 && "bg-error-container text-on-error-container",
          myNet === 0 && "bg-secondary-container text-on-secondary-container",
        )}
      >
        <HandCoins className="size-6 shrink-0" aria-hidden />
        <div>
          <p className="body-medium">{myNet > 0 ? "You're owed" : myNet < 0 ? "You owe" : "You're all square"}</p>
          {myNet !== 0 && <p className="headline-small tabular-nums">{fmt(Math.abs(myNet))}</p>}
        </div>
      </section>

      {/* Who owes whom */}
      <section aria-labelledby="owes-heading" className="flex flex-col gap-3">
        <div className="flex flex-col gap-3">
          <h3 id="owes-heading" className="title-medium">
            Who owes whom
          </h3>
          <SegmentedButton
            ariaLabel="Summary view"
            value={view}
            onChange={setView}
            options={[
              { value: "pairs", label: "Pair by pair" },
              { value: "simple", label: "Fewest transfers" },
            ]}
          />
          <p className="body-small text-on-surface-variant">
            {view === "pairs"
              ? "What each person owes each other person, after cancelling out debts in both directions."
              : "The smallest number of payments that settles everyone. You may pay someone you never shared a bill with; it works out the same."}
          </p>
        </div>

        {debts.length === 0 ? (
          <p className="rounded-md bg-surface-container-low p-4 body-medium text-on-surface-variant">Everyone is square. Nothing to pay.</p>
        ) : (
          <ul className="-mx-2 flex flex-col">
            {debts.map((d) => {
              const involvesMe = d.from === me || d.to === me;
              return (
                <li key={`${d.from}-${d.to}`} className={cn("flex flex-col gap-2 rounded-md px-2 py-3", involvesMe && "bg-surface-container-low")}>
                  <div className="flex items-center gap-3">
                    <Avatar name={member(d.from).displayName} src={member(d.from).photoURL} className="size-8 label-medium" />
                    <ArrowRight className="size-4 shrink-0 text-on-surface-variant" aria-hidden />
                    <Avatar name={member(d.to).displayName} src={member(d.to).photoURL} className="size-8 label-medium" />
                    <p className="body-large min-w-0 flex-1">
                      <span className="font-medium">{name(d.from)}</span> {d.from === me ? "owe" : "owes"}{" "}
                      <span className="font-medium">{d.to === me ? "you" : member(d.to).displayName}</span>
                    </p>
                    <span className="title-medium tabular-nums">{fmt(d.amount)}</span>
                  </div>
                  {d.to === me && (
                    <div className="flex justify-end">
                      <Button variant="tonal" size="sm" onClick={() => setPayFrom(d)}>
                        Record payment
                      </Button>
                    </div>
                  )}
                  {d.from === me && (
                    <p className="body-small pl-[92px] text-on-surface-variant">
                      Pay {member(d.to).displayName}, then ask them to record it here.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Spending */}
      <section aria-labelledby="totals-heading" className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h3 id="totals-heading" className="title-medium">
            Spending
          </h3>
          <span className="body-medium text-on-surface-variant">Total {fmt(totalSpent)}</span>
        </div>
        <div className="overflow-x-auto rounded-md border border-outline-variant">
          <table className="w-full body-medium">
            <thead className="bg-surface-container-low text-left text-on-surface-variant">
              <tr>
                <th className="px-3 py-2 font-medium">Person</th>
                <th className="px-3 py-2 text-right font-medium">Paid</th>
                <th className="px-3 py-2 text-right font-medium">Their share</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const t = totals.get(m.uid) ?? { paid: 0, share: 0 };
                return (
                  <tr key={m.uid} className="border-t border-outline-variant">
                    <td className="px-3 py-2">{m.uid === me ? `${m.displayName} (you)` : m.displayName}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt(t.paid)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt(t.share)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payments */}
      {payments.length > 0 && (
        <section aria-labelledby="payments-heading" className="flex flex-col gap-1">
          <h3 id="payments-heading" className="title-medium">
            Payments
          </h3>
          <ul className="-mx-2 flex flex-col">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-sm px-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="body-large truncate">
                    {name(p.from)} paid {p.to === me ? "you" : member(p.to).displayName}
                  </p>
                  <p className="body-small text-on-surface-variant">
                    {dateFmt.format(p.createdAtMs)}
                    {p.note && ` · ${p.note}`}
                    {p.cleared && " · Settled up"}
                  </p>
                </div>
                <span className="body-large tabular-nums">{fmt(p.amount)}</span>
                {p.to === me && !p.cleared && (
                  <IconButton aria-label="Delete payment" title="Delete payment" onClick={() => deletePayment(p.id)}>
                    <Trash2 />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <RecordPaymentDialog ctx={ctx} from={payFrom?.from ?? null} suggested={payFrom?.amount ?? 0} onOpenChange={(o) => !o && setPayFrom(null)} />
    </div>
  );
}
