import { NextResponse } from "next/server";
import { getRoom, HttpError, newParticipant, requireUser, roomRefs, withErrors } from "@/lib/server";


/** Signed-in user joins the lobby. Safe to call twice. */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { db, roomRef, participantsRef } = roomRefs(id);

  const result = await db.runTransaction(async (tx) => {
    const room = await getRoom(tx, roomRef);
    const meRef = participantsRef.doc(user.uid);
    const meSnap = await tx.get(meRef);

    if (meSnap.exists) return { joined: true, alreadyJoined: true }; // edge case: double join / two devices
    if (room.status !== "lobby") throw new HttpError(409, "This room has already started — you can't join now.");
    if (room.locked) throw new HttpError(409, "The host has locked this room.");

    tx.set(meRef, newParticipant(user));
    return { joined: true, alreadyJoined: false };
  });

  return NextResponse.json(result);
});
