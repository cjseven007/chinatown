import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { assertRoomHost, getRoom, HttpError, requireUser, roomRefs, withErrors } from "@/lib/server";


/** Host starts the spinning session. Locks the room and freezes the player list. */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { db, roomRef, participantsRef } = roomRefs(id);

  const count = await db.runTransaction(async (tx) => {
    const room = await getRoom(tx, roomRef);
    assertRoomHost(room, user.uid);
    if (room.status !== "lobby") throw new HttpError(409, "The spin has already started.");

    // Reading the participants inside the transaction means a join racing with Start
    // can't sneak in: Firestore transactions are serializable, so one of them retries.
    const parts = await tx.get(participantsRef);
    if (parts.size < 2) throw new HttpError(409, "You need at least 2 people to start.");

    // Make sure everyone starts clean (e.g. after a reset).
    for (const p of parts.docs) {
      tx.update(p.ref, { receiverUid: null, giverUid: null, spunAt: null });
    }
    tx.update(roomRef, {
      status: "spinning",
      locked: true,
      participantCount: parts.size,
      startedAt: FieldValue.serverTimestamp(),
      finishedAt: null,
    });
    return parts.size;
  });

  return NextResponse.json({ ok: true, participantCount: count });
});
