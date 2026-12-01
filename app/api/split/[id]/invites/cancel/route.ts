import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { HttpError, readJson, requireUser, withErrors } from "@/lib/server";
import { assertMember, getSplitRoom, inviteDocId, invitePath, splitRefs, updateFields } from "@/lib/split/server";

/** Cancel a pending invite (the person who sent it, or the owner). Body: { email } */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const email = String((await readJson(req)).email ?? "").trim().toLowerCase();
  const { db, roomRef } = splitRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    const invite = room.pendingInvites?.[email];
    if (!invite) return;
    if (invite.invitedBy !== user.uid && room.ownerUid !== user.uid) {
      throw new HttpError(403, "Only the person who sent the invite, or the owner, can cancel it.");
    }
    updateFields(tx, roomRef, [[invitePath(email), FieldValue.delete()]]);
    tx.delete(getAdminDb().collection("splitInvites").doc(inviteDocId(id, email)));
  });
  return NextResponse.json({ ok: true });
});
