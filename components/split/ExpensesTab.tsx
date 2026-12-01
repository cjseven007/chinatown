"use client";

import { Receipt } from "lucide-react";
import { settleProgress } from "@/lib/split/math";
import type { Transaction } from "@/lib/split/types";
import { cn } from "@/lib/utils";
import type { RoomCtx } from "@/components/split/room-context";
import { EmptyState } from "@/components/States";

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

/** What this expense means for me, in one short line. */
function myLine(t: Transaction, me: string, fmt: (n: number) => string): { text: string; tone: "owe" | "lent" | "none" | "done" } {
  const mine = t.shares.find((s) => s.uid === me);
  if (t.paidBy === me) {
    const lent = t.shares.filter((s) => s.uid !== me && !s.settled).reduce((a, s) => a + s.amount, 0);
    return lent > 0 ? { text: `You lent ${fmt(lent)}`, tone: "lent" } : { text: "All paid back", tone: "done" };
  }
  if (!mine || mine.amount === 0) return { text: "Not involved", tone: "none" };
  return mine.settled ? { text: "You paid back", tone: "done" } : { text: `You owe ${fmt(mine.amount)}`, tone: "owe" };
}

export function ExpensesTab({ ctx, onOpen, onAdd }: { ctx: RoomCtx; onOpen: (t: Transaction) => void; onAdd: () => void }) {
  const { transactions, me, fmt, member } = ctx;

  if (transactions.length === 0) {
    return (
      <EmptyState icon={Receipt} title="No expenses yet">
        <p>Add the first one with the button below.</p>
        <button type="button" onClick={onAdd} className="sr-only">
          Add expense
        </button>
      </EmptyState>
    );
  }

  // Group by date (already sorted newest first).
  const groups: { date: string; items: Transaction[] }[] = [];
  for (const t of transactions) {
    const last = groups[groups.length - 1];
    if (last && last.date === t.date) last.items.push(t);
    else groups.push({ date: t.date, items: [t] });
  }

  return (
    <div className="flex flex-col pb-28">
      {groups.map((g) => (
        <section key={g.date} aria-label={g.date}>
          <h3 className="title-small px-4 pb-1 pt-4 text-on-surface-variant">{dayFmt.format(new Date(g.date + "T00:00:00"))}</h3>
          <ul>
            {g.items.map((t) => {
              const line = myLine(t, me, fmt);
              const p = settleProgress(t);
              const done = p.total > 0 && p.settled === p.total;
              return (
                <li key={t.id}>
                  <button type="button" onClick={() => onOpen(t)} className="state-layer flex w-full items-center gap-4 px-4 py-3 text-left">
                    <div
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-full",
                        done ? "bg-surface-container-highest text-on-surface-variant" : "bg-primary-container text-on-primary-container",
                      )}
                    >
                      <Receipt className="size-5" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="body-large truncate">{t.title}</p>
                      <p className="body-medium truncate text-on-surface-variant">
                        {t.paidBy === me ? "You" : member(t.paidBy).displayName} paid
                        {p.total > 0 && (done ? " · Settled" : ` · ${p.settled}/${p.total} settled`)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="body-large tabular-nums">{fmt(t.amount)}</p>
                      <p
                        className={cn(
                          "label-medium",
                          line.tone === "owe" && "text-error",
                          line.tone === "lent" && "text-primary",
                          (line.tone === "none" || line.tone === "done") && "text-on-surface-variant",
                        )}
                      >
                        {line.text}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
