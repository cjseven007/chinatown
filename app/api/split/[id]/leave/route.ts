import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { isInvolved } from "@/lib/split/math";
import { HttpError, requireUser, withErrors } from "@/lib/server";
import { assertMember, getSplitRoom, loadLedger, splitRefs } from "@/lib/split/server";

/** Leave the room yourself — only if you aren't part of any expense or payment. */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { db, roomRef, membersRef } = splitRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    if (room.ownerUid === user.uid) {
      throw new HttpError(409, "You own this room, so you can't leave it. Delete the room instead.");
    }
    const { transactions, payments } = await loadLedger(tx, id);
    if (isInvolved(user.uid, transactions, payments)) {
      throw new HttpError(409, "You can't leave while you're part of an expense or payment.");
    }
    tx.delete(membersRef.doc(user.uid));
    tx.update(roomRef, { memberUids: FieldValue.arrayRemove(user.uid) });
  });
  return NextResponse.json({ ok: true });
});
