import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { HttpError, readJson, requireUser, withErrors } from "@/lib/server";
import { invitePath, memberData, splitRefs, updateFields } from "@/lib/split/server";

/** Invitee accepts or declines an email invite. Body: { inviteId, accept } */
export const POST = withErrors(async (req: Request) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  const inviteId = String(body.inviteId ?? "");
  const accept = body.accept === true;
  const email = user.email?.toLowerCase();
  if (!email) throw new HttpError(400, "Your account has no email address.");

  const db = getAdminDb();
  const inviteRef = db.collection("splitInvites").doc(inviteId);

  const result = await db.runTransaction(async (tx) => {
    const inviteSnap = await tx.get(inviteRef);
    if (!inviteSnap.exists) throw new HttpError(404, "This invite no longer exists.");
    const invite = inviteSnap.data() as { roomId: string; email: string };
    if (invite.email !== email) throw new HttpError(403, "This invite was sent to a different email.");

    const { roomRef, membersRef } = splitRefs(invite.roomId);
    const roomSnap = await tx.get(roomRef);
    tx.delete(inviteRef);
    if (!roomSnap.exists) return { roomId: null, joined: false }; // room deleted meanwhile

    const memberUids = (roomSnap.get("memberUids") as string[]) ?? [];
    const fields: [ReturnType<typeof invitePath> | string, unknown][] = [[invitePath(email), FieldValue.delete()]];
    if (accept && !memberUids.includes(user.uid)) {
      tx.set(membersRef.doc(user.uid), memberData(user));
      fields.push(["memberUids", FieldValue.arrayUnion(user.uid)]);
    }
    updateFields(tx, roomRef, fields);
    return { roomId: invite.roomId, joined: accept };
  });
  return NextResponse.json(result);
});
