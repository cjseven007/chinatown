import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { HttpError, readJson, requireUser, withErrors } from "@/lib/server";
import { assertMember, getSplitRoom, parseTransactionInput, splitRefs } from "@/lib/split/server";
import type { Share } from "@/lib/split/types";

type Ctx = { params: Promise<{ id: string; tid: string }> };

/** Only the person who created the expense can edit it. */
export const PUT = withErrors(async (req: Request, { params }: Ctx) => {
  const { id, tid } = await params;
  const user = await requireUser(req);
  const body = await readJson(req);
  const { db, roomRef, txRef } = splitRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    const snap = await tx.get(txRef.doc(tid));
    if (!snap.exists) throw new HttpError(404, "This expense was deleted.");
    if (snap.get("createdBy") !== user.uid) throw new HttpError(403, "Only the person who added this expense can edit it.");

    const input = parseTransactionInput(body, room.memberUids);
    const oldShares = (snap.get("shares") as Share[]) ?? [];
    const samePayer = snap.get("paidBy") === input.paidBy;
    // Keep a share's "settled" tick only if nothing about that share changed.
    const shares = input.shares.map((s) => ({
      ...s,
      settled: samePayer && oldShares.some((o) => o.uid === s.uid && o.amount === s.amount && o.settled),
    }));
    tx.update(txRef.doc(tid), { ...input, shares, updatedAt: FieldValue.serverTimestamp() });
  });
  return NextResponse.json({ ok: true });
});

/** Only the person who created the expense can delete it. */
export const DELETE = withErrors(async (req: Request, { params }: Ctx) => {
  const { id, tid } = await params;
  const user = await requireUser(req);
  const { db, roomRef, txRef } = splitRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    const snap = await tx.get(txRef.doc(tid));
    if (!snap.exists) return;
    if (snap.get("createdBy") !== user.uid) throw new HttpError(403, "Only the person who added this expense can delete it.");
    tx.delete(txRef.doc(tid));
  });
  return NextResponse.json({ ok: true });
});
