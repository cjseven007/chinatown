import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { isInvolved } from "@/lib/split/math";
import { HttpError, readJson, requireUser, withErrors } from "@/lib/server";
import { getSplitRoom, loadLedger, splitRefs } from "@/lib/split/server";

/** Owner removes a member — only if that member isn't part of any expense or payment. Body: { uid } */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { uid } = await readJson(req);
  if (typeof uid !== "string" || !uid) throw new HttpError(400, "Missing uid");
  const { db, roomRef, membersRef } = splitRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    if (room.ownerUid !== user.uid) throw new HttpError(403, "Only the room owner can remove people.");
    if (uid === room.ownerUid) throw new HttpError(409, "The owner can't be removed.");
    if (!room.memberUids.includes(uid)) return; // already gone
    const { transactions, payments } = await loadLedger(tx, id);
    if (isInvolved(uid, transactions, payments)) {
      throw new HttpError(409, "They're part of an expense or payment, so they can't be removed.");
    }
    tx.delete(membersRef.doc(uid));
    tx.update(roomRef, { memberUids: FieldValue.arrayRemove(uid) });
  });
  return NextResponse.json({ ok: true });
});
