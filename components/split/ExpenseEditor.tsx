"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { apiPost, apiPut, errorMessage } from "@/lib/api";
import { formatMoney, parseMoney, splitEvenly, toInputValue } from "@/lib/split/math";
import type { SplitMode, Transaction } from "@/lib/split/types";
import { cn } from "@/lib/utils";
import type { RoomCtx } from "@/components/split/room-context";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SegmentedButton } from "@/components/ui/segmented-button";
import { Select } from "@/components/ui/select";
import { TextField } from "@/components/ui/text-field";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Add or edit an expense. Full-screen on phones, a dialog on larger screens (Material 3). */
export function ExpenseEditor({
  ctx,
  open,
  onOpenChange,
  editing,
}: {
  ctx: RoomCtx;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Transaction | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-y-auto max-sm:inset-0 max-sm:h-dvh max-sm:w-full max-sm:min-w-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-h-[90dvh] sm:w-[560px]">
        {/* Re-mount the form each time it opens so it starts from the right values. */}
        {open && <ExpenseForm key={editing?.id ?? "new"} ctx={ctx} editing={editing} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ExpenseForm({ ctx, editing, onDone }: { ctx: RoomCtx; editing: Transaction | null; onDone: () => void }) {
  const { members, me, room, roomId } = ctx;
  const [title, setTitle] = useState(editing?.title ?? "");
  const [amountText, setAmountText] = useState(editing ? toInputValue(editing.amount) : "");
  const [paidBy, setPaidBy] = useState(editing?.paidBy ?? me);
  const [date, setDate] = useState(editing?.date ?? today());
  const [mode, setMode] = useState<SplitMode>(editing?.splitMode ?? "even");
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(editing ? editing.shares.map((s) => s.uid) : members.map((m) => m.uid)),
  );
  const [custom, setCustom] = useState<Record<string, string>>(() =>
    Object.fromEntries((editing?.shares ?? []).map((s) => [s.uid, toInputValue(s.amount)])),
  );
  const [saving, setSaving] = useState(false);
  const [focused, setFocused] = useState<string | null>(null); // row showing the "+rest" shortcut

  // Keep everyone who's in the existing expense visible even if they're no longer a member.
  const people = useMemo(() => {
    const ids = new Set(members.map((m) => m.uid));
    const extra = (editing?.shares ?? []).filter((s) => !ids.has(s.uid)).map((s) => ctx.member(s.uid));
    return [...members, ...extra];
  }, [members, editing, ctx]);

  const total = parseMoney(amountText);
  const selectedIds = people.filter((p) => selected.has(p.uid)).map((p) => p.uid);
  const evenShares = total !== null ? splitEvenly(total, selectedIds) : [];
  const customShares = selectedIds.map((uid) => ({ uid, amount: parseMoney(custom[uid] ?? "") }));
  const customSum = customShares.reduce((a, s) => a + (s.amount ?? 0), 0);
  const customInvalid = customShares.some((s) => s.amount === null);
  const remaining = (total ?? 0) - customSum;

  const fmt = (minor: number) => formatMoney(minor, room.currency);

  let problem: string | null = null;
  if (!title.trim()) problem = "Add a name for the expense.";
  else if (total === null || total <= 0) problem = "Enter a valid amount, like 25.90.";
  else if (selectedIds.length === 0) problem = "Choose at least one person to split with.";
  else if (mode === "custom" && customInvalid) problem = "Fill in an amount for everyone selected (0 is fine).";
  else if (mode === "custom" && remaining !== 0)
    problem = remaining > 0 ? `${fmt(remaining)} still to assign.` : `Over the total by ${fmt(-remaining)}.`;

  function toggle(uid: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }

  function fillRemainder(uid: string) {
    const current = parseMoney(custom[uid] ?? "") ?? 0;
    const value = Math.max(0, current + remaining);
    setCustom((c) => ({ ...c, [uid]: toInputValue(value) }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (problem || total === null) return;
    setSaving(true);
    const body = {
      title: title.trim(),
      amount: total,
      paidBy,
      date,
      splitMode: mode,
      shares: mode === "even" ? evenShares : customShares.map((s) => ({ uid: s.uid, amount: s.amount ?? 0 })),
    };
    try {
      if (editing) await apiPut(`/api/split/${roomId}/transactions/${editing.id}`, body);
      else await apiPost(`/api/split/${roomId}/transactions`, body);
      toast(editing ? "Expense updated" : "Expense added");
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
      setSaving(false);
    }
  }

  const bg = "bg-surface-container-high";
  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div>
        <DialogTitle>{editing ? "Edit expense" : "Add expense"}</DialogTitle>
        <DialogDescription className="mt-1">Amounts are in {room.currency}.</DialogDescription>
      </div>

      <TextField label="What was it for?" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required labelBg={bg} autoFocus={!editing} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label={`Amount (${room.currency})`} value={amountText} onChange={(e) => setAmountText(e.target.value)} inputMode="decimal" required labelBg={bg} />
        <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required labelBg={bg} />
      </div>
      <Select label="Paid by" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} labelBg={bg}>
        {members.map((m) => (
          <option key={m.uid} value={m.uid}>
            {m.uid === me ? `${m.displayName} (you)` : m.displayName}
          </option>
        ))}
      </Select>

      <div className="flex flex-col gap-2">
        <p className="label-large text-on-surface-variant">Split</p>
        <SegmentedButton
          ariaLabel="How to split"
          value={mode}
          onChange={(v) => {
            setMode(v);
            // Pre-fill exact amounts from the even split so you only adjust what's different.
            if (v === "custom" && total !== null) {
              setCustom(Object.fromEntries(evenShares.map((s) => [s.uid, toInputValue(s.amount)])));
            }
          }}
          options={[
            { value: "even", label: "Evenly" },
            { value: "custom", label: "Exact amounts" },
          ]}
        />
      </div>

      <div className="flex items-center justify-between px-1">
        <p className="label-large text-on-surface-variant">
          Between {selectedIds.length} {selectedIds.length === 1 ? "person" : "people"}
        </p>
        <Button
          type="button"
          variant="text"
          size="sm"
          onClick={() =>
            setSelected(selected.size === people.length ? new Set() : new Set(people.map((p) => p.uid)))
          }
        >
          {selected.size === people.length ? "Clear all" : "Select all"}
        </Button>
      </div>

      <ul className="-mx-2 -mt-2 flex flex-col">
        {people.map((p) => {
          const on = selected.has(p.uid);
          const even = evenShares.find((s) => s.uid === p.uid);
          return (
            <li key={p.uid} className={cn("flex min-h-14 items-center gap-3 rounded-sm px-2 py-1", !on && "opacity-60")}>
              <input
                type="checkbox"
                className="size-[18px] shrink-0 cursor-pointer accent-primary"
                checked={on}
                onChange={() => toggle(p.uid)}
                aria-label={`Include ${p.displayName}`}
              />
              <Avatar name={p.displayName} src={p.photoURL} className="size-8 label-medium" />
              <span className="body-large min-w-0 flex-1 truncate">
                {p.displayName}
                {p.uid === me && <span className="text-on-surface-variant"> (you)</span>}
              </span>
              {on && mode === "even" && (
                <span className="body-large tabular-nums text-on-surface-variant">{even ? fmt(even.amount) : "—"}</span>
              )}
              {on && mode === "custom" && (
                <div className="flex items-center gap-1">
                  {remaining !== 0 && focused === p.uid && (
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      onMouseDown={(e) => e.preventDefault() /* keep the input focused */}
                      onClick={() => fillRemainder(p.uid)}
                      title="Put the remaining amount here"
                    >
                      {remaining > 0 ? "+rest" : "−over"}
                    </Button>
                  )}
                  <input
                    value={custom[p.uid] ?? ""}
                    onChange={(e) => setCustom((c) => ({ ...c, [p.uid]: e.target.value }))}
                    onFocus={() => setFocused(p.uid)}
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-label={`Amount for ${p.displayName}`}
                    className={cn(
                      "h-10 w-24 rounded-xs border bg-transparent px-2 text-right body-large tabular-nums outline-none focus:border-2 focus:border-primary",
                      parseMoney(custom[p.uid] ?? "") === null && (custom[p.uid] ?? "") !== "" ? "border-error" : "border-outline",
                    )}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {mode === "custom" && total !== null && (
        <p className={cn("rounded-sm px-3 py-2 body-medium", remaining === 0 ? "bg-secondary-container text-on-secondary-container" : "bg-error-container text-on-error-container")}>
          {remaining === 0 ? `Adds up to ${fmt(total)}` : remaining > 0 ? `${fmt(remaining)} left to assign` : `${fmt(-remaining)} over the total`}
        </p>
      )}

      {/* The remaining-amount banner above already explains custom-split problems. */}
      {problem && (title || amountText) && !(mode === "custom" && total !== null && !customInvalid && remaining !== 0) && (
        <p className="body-small px-1 text-on-surface-variant">{problem}</p>
      )}

      <DialogActions className="sticky bottom-0 -mx-6 -mb-6 bg-surface-container-high px-6 pb-6 pt-2">
        <Button type="button" variant="text" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || problem !== null}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </DialogActions>
    </form>
  );
}
