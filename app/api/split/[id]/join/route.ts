import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { requireUser, withErrors } from "@/lib/server";
import { getSplitRoom, inviteDocId, invitePath, memberData, splitRefs, updateFields } from "@/lib/split/server";

/** Join through the invite link (instant). Also clears any pending email invite for this person. */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { db, roomRef, membersRef } = splitRefs(id);
  const email = user.email?.toLowerCase();

  const result = await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    if (room.memberUids.includes(user.uid)) return { name: room.name, alreadyMember: true };
    tx.set(membersRef.doc(user.uid), memberData(user));
    updateFields(tx, roomRef, [
      ["memberUids", FieldValue.arrayUnion(user.uid)],
      ...(email && room.pendingInvites?.[email] ? [[invitePath(email), FieldValue.delete()] as [ReturnType<typeof invitePath>, unknown]] : []),
    ]);
    if (email) tx.delete(getAdminDb().collection("splitInvites").doc(inviteDocId(id, email)));
    return { name: room.name, alreadyMember: false };
  });
  return NextResponse.json(result);
});
