"use client";

import { useState } from "react";
import { CircleCheck, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiPost, errorMessage } from "@/lib/api";
import { settleProgress } from "@/lib/split/math";
import type { Transaction } from "@/lib/split/types";
import { cn } from "@/lib/utils";
import type { RoomCtx } from "@/components/split/room-context";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogActions, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export function ExpenseDetail({
  ctx,
  tx,
  onOpenChange,
  onEdit,
}: {
  ctx: RoomCtx;
  tx: Transaction | null;
  onOpenChange: (o: boolean) => void;
  onEdit: (t: Transaction) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!tx) return null;

  const { me, fmt, member, roomId } = ctx;
  const iAmPayer = tx.paidBy === me;
  const iAmCreator = tx.createdBy === me;
  const progress = settleProgress(tx);
  const allSettled = progress.total > 0 && progress.settled === progress.total;

  async function settle(body: { uid?: string; all?: boolean; settled: boolean }, key: string) {
    if (!tx) return;
    setBusy(key);
    try {
      await apiPost(`/api/split/${roomId}/transactions/${tx.id}/settle`, body);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!tx) return;
    try {
      await apiDelete(`/api/split/${roomId}/transactions/${tx.id}`);
      toast("Expense deleted");
      onOpenChange(false);
    } catch (e) {
      toast.error(errorMessage(e));
      throw e;
    }
  }

  return (
    <>
      <Dialog open={!!tx} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:w-[480px]">
          <div className="flex flex-col gap-1">
            <DialogTitle className="break-words">{tx.title}</DialogTitle>
            <p className="display-small tabular-nums">{fmt(tx.amount)}</p>
            <DialogDescription>
              {dateFmt.format(new Date(tx.date + "T00:00:00"))} · Paid by {iAmPayer ? "you" : member(tx.paidBy).displayName}
              {tx.createdBy !== tx.paidBy && ` · Added by ${iAmCreator ? "you" : member(tx.createdBy).displayName}`}
            </DialogDescription>
          </div>

          <div className="flex items-center justify-between">
            <p className="title-small text-on-surface-variant">
              {tx.splitMode === "even" ? "Split evenly" : "Exact amounts"} · {tx.shares.length}{" "}
              {tx.shares.length === 1 ? "person" : "people"}
            </p>
            {progress.total > 0 && (
              <span className={cn("rounded-sm px-2 py-0.5 label-medium", allSettled ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container-highest text-on-surface-variant")}>
                {allSettled ? "Settled" : `${progress.settled}/${progress.total} settled`}
              </span>
            )}
          </div>

          <ul className="-mx-2 flex flex-col">
            {tx.shares.map((s) => {
              const m = member(s.uid);
              const isPayer = s.uid === tx.paidBy;
              return (
                <li key={s.uid} className="flex min-h-14 items-center gap-3 rounded-sm px-2 py-1">
                  <Avatar name={m.displayName} src={m.photoURL} className="size-8 label-medium" />
                  <div className="min-w-0 flex-1">
                    <p className="body-large truncate">
                      {m.displayName}
                      {s.uid === me && <span className="text-on-surface-variant"> (you)</span>}
                    </p>
                    <p className={cn("body-small", s.settled ? "text-primary" : "text-on-surface-variant")}>
                      {isPayer ? "Paid the bill" : s.settled ? "Paid back" : "Not paid back yet"}
                    </p>
                  </div>
                  <span className="body-large tabular-nums">{fmt(s.amount)}</span>
                  {iAmPayer && !isPayer && s.amount > 0 && (
                    <input
                      type="checkbox"
                      className="size-[18px] shrink-0 cursor-pointer accent-primary"
                      checked={s.settled}
                      disabled={busy !== null}
                      onChange={(e) => settle({ uid: s.uid, settled: e.target.checked }, s.uid)}
                      aria-label={`${m.displayName} has paid you back`}
                      title="Tick when they've paid you back"
                    />
                  )}
                </li>
              );
            })}
          </ul>

          {iAmPayer && progress.total > 0 && (
            <p className="body-small text-on-surface-variant">You paid, so you can tick off people as they pay you back.</p>
          )}

          <DialogActions className="flex-wrap">
            {iAmCreator && (
              <>
                <Button variant="errorText" onClick={() => setConfirmDelete(true)} className="mr-auto">
                  <Trash2 /> Delete
                </Button>
                <Button variant="text" onClick={() => onEdit(tx)}>
                  <Pencil /> Edit
                </Button>
              </>
            )}
            {iAmPayer && progress.total > 0 && (
              <Button
                variant="tonal"
                disabled={busy !== null}
                onClick={() => settle({ all: true, settled: !allSettled }, "all")}
              >
                <CircleCheck /> {allSettled ? "Mark unsettled" : "Settle all"}
              </Button>
            )}
            {!iAmCreator && !iAmPayer && (
              <Button variant="text" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            )}
          </DialogActions>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete expense?"
        description={`“${tx.title}” (${fmt(tx.amount)}) will be removed and balances recalculated.`}
        confirmLabel="Delete"
        destructive
        onConfirm={remove}
      />
    </>
  );
}
