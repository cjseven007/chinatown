import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { autoClearPlan, netBalances, pairNet } from "@/lib/split/math";
import { HttpError, readJson, requireUser, withErrors } from "@/lib/server";
import { assertMember, getSplitRoom, loadLedger, splitRefs } from "@/lib/split/server";
import type { Share } from "@/lib/split/types";

/**
 * The person who RECEIVED money records it ("Bea paid me RM50"). Any amount, any time.
 * If that makes the two of them square (or everyone square), the matching expense shares
 * are marked settled automatically. Body: { from, amount, note? }
 */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const body = await readJson(req);
  const from = String(body.from ?? "");
  const amount = body.amount as number;
  const note = String(body.note ?? "").trim().slice(0, 120);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new HttpError(400, "Enter an amount above zero.");
  if (from === user.uid) throw new HttpError(400, "You can't record a payment from yourself.");

  const { db, roomRef, txRef, payRef } = splitRefs(id);
  const newRef = payRef.doc();

  const result = await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    if (!room.memberUids.includes(from)) throw new HttpError(400, "That person isn't in the room.");
    const { transactions, payments } = await loadLedger(tx, id);

    // Guard against typos. Allowed up to the larger of:
    //  - what they owe you directly ("pair by pair" view), or
    //  - what the overall balances allow ("fewest transfers" view, where you may be paid by
    //    someone you never shared an expense with).
    const net = netBalances(transactions, payments);
    const direct = Math.max(0, pairNet(from, user.uid, transactions, payments));
    const overall = Math.min(Math.max(0, -(net.get(from) ?? 0)), Math.max(0, net.get(user.uid) ?? 0));
    const max = Math.max(direct, overall);
    if (max === 0) throw new HttpError(409, "There's nothing outstanding between you to pay back.");
    if (amount > max) throw new HttpError(400, `That's more than is outstanding (max ${(max / 100).toFixed(2)}).`);

    const newPayment = { id: newRef.id, from, to: user.uid, amount, cleared: false };
    const plan = autoClearPlan(transactions, [...payments, newPayment], { a: from, b: user.uid });

    // Apply: tick shares, clear payments (including the new one if it's part of the clear).
    const byTx = new Map<string, Set<string>>();
    for (const s of plan.shares) byTx.set(s.txId, (byTx.get(s.txId) ?? new Set()).add(s.uid));
    for (const [txId, uids] of byTx) {
      const t = transactions.find((x) => x.id === txId)!;
      tx.update(txRef.doc(txId), {
        shares: t.shares.map((s: Share) => (uids.has(s.uid) ? { ...s, settled: true } : s)),
      });
    }
    for (const pid of plan.paymentIds) {
      if (pid !== newRef.id) tx.update(payRef.doc(pid), { cleared: true });
    }
    tx.set(newRef, {
      from,
      to: user.uid,
      amount,
      note,
      cleared: plan.paymentIds.includes(newRef.id),
      createdAt: FieldValue.serverTimestamp(),
    });
    return { id: newRef.id, autoCleared: plan.scope, sharesSettled: plan.shares.length };
  });
  return NextResponse.json(result);
});
