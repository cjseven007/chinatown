import { NextResponse } from "next/server";
import { HttpError, requireUser, withErrors } from "@/lib/server";
import { assertMember, getSplitRoom, splitRefs } from "@/lib/split/server";

/** The person who recorded a payment can delete it — unless it was already part of an automatic clear. */
export const DELETE = withErrors(async (req: Request, { params }: { params: Promise<{ id: string; pid: string }> }) => {
  const { id, pid } = await params;
  const user = await requireUser(req);
  const { db, roomRef, payRef } = splitRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    const snap = await tx.get(payRef.doc(pid));
    if (!snap.exists) return;
    if (snap.get("to") !== user.uid) throw new HttpError(403, "Only the person who recorded this payment can delete it.");
    if (snap.get("cleared")) {
      throw new HttpError(409, "This payment settled some expenses automatically, so it can't be deleted. Untick those shares instead.");
    }
    tx.delete(payRef.doc(pid));
  });
  return NextResponse.json({ ok: true });
});
