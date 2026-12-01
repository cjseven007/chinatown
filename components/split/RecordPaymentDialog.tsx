"use client";

import { useState } from "react";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import { parseMoney, toInputValue } from "@/lib/split/math";
import type { RoomCtx } from "@/components/split/room-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";

/** The person who got paid records it. Amount defaults to the full outstanding amount. */
export function RecordPaymentDialog({
  ctx,
  from,
  suggested,
  onOpenChange,
}: {
  ctx: RoomCtx;
  from: string | null;
  suggested: number;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={!!from} onOpenChange={onOpenChange}>
      <DialogContent>
        {from && <PaymentForm key={from} ctx={ctx} from={from} suggested={suggested} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({ ctx, from, suggested, onDone }: { ctx: RoomCtx; from: string; suggested: number; onDone: () => void }) {
  const [amountText, setAmountText] = useState(toInputValue(suggested));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const amount = parseMoney(amountText);
  const name = ctx.member(from).displayName;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!amount) return;
    setSaving(true);
    try {
      const r = await apiPost<{ autoCleared: "none" | "pair" | "all"; sharesSettled: number }>(
        `/api/split/${ctx.roomId}/payments`,
        { from, amount, note },
      );
      toast(
        r.autoCleared === "all"
          ? "Everyone is square. All expenses marked settled."
          : r.autoCleared === "pair"
            ? `You and ${name} are square. ${r.sharesSettled} share${r.sharesSettled === 1 ? "" : "s"} marked settled.`
            : `Recorded ${ctx.fmt(amount)} from ${name}.`,
      );
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <DialogTitle>Record payment from {name}</DialogTitle>
      <DialogDescription>
        Only record money you&apos;ve actually received. Outstanding: {ctx.fmt(suggested)}. You can record part of it.
      </DialogDescription>
      <TextField
        label={`Amount received (${ctx.room.currency})`}
        value={amountText}
        onChange={(e) => setAmountText(e.target.value)}
        inputMode="decimal"
        required
        autoFocus
        labelBg="bg-surface-container-high"
        supportingText={amount === null ? "Enter an amount like 25.50" : amount > suggested ? "That's more than the outstanding amount" : undefined}
      />
      <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} labelBg="bg-surface-container-high" supportingText="e.g. DuitNow, cash" />
      <DialogActions>
        <Button type="button" variant="text" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="text" disabled={saving || !amount || amount <= 0 || amount > suggested}>
          {saving ? "Saving…" : "Record"}
        </Button>
      </DialogActions>
    </form>
  );
}
