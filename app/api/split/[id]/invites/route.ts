import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { HttpError, readJson, requireUser, withErrors } from "@/lib/server";
import {
  assertMember,
  displayNameOf,
  getSplitRoom,
  inviteDocId,
  invitePath,
  isEmail,
  splitRefs,
  updateFields,
} from "@/lib/split/server";

/**
 * Any member invites someone by email. The invitee sees it on their split home page and must
 * accept. Works even if they've never used the app. Body: { email }
 */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const email = String((await readJson(req)).email ?? "").trim().toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, "Enter a valid email address.");
  if (email === user.email?.toLowerCase()) throw new HttpError(400, "That's your own email.");

  const { db, roomRef, membersRef } = splitRefs(id);
  const inviteRef = getAdminDb().collection("splitInvites").doc(inviteDocId(id, email));

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    const existing = await tx.get(membersRef.where("email", "==", email).limit(1));
    if (!existing.empty) throw new HttpError(409, "That person is already in the room.");
    if (room.pendingInvites?.[email]) throw new HttpError(409, "That email has already been invited.");

    const invitedByName = displayNameOf(user);
    tx.set(inviteRef, {
      roomId: id,
      roomName: room.name,
      email,
      invitedBy: user.uid,
      invitedByName,
      createdAt: FieldValue.serverTimestamp(),
    });
    updateFields(tx, roomRef, [[invitePath(email), { invitedBy: user.uid, invitedByName }]]);
  });
  return NextResponse.json({ ok: true });
});
