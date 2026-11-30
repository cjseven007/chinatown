import { NextResponse } from "next/server";
import { assertRoomHost, getRoom, requireUser, roomRefs, withErrors } from "@/lib/server";


/** Host wipes all results and sends everyone back to the lobby (the room stays locked). */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { db, roomRef, participantsRef } = roomRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getRoom(tx, roomRef);
    assertRoomHost(room, user.uid);
    const parts = await tx.get(participantsRef);
    for (const p of parts.docs) {
      tx.update(p.ref, { receiverUid: null, giverUid: null, spunAt: null });
    }
    tx.update(roomRef, { status: "lobby", startedAt: null, finishedAt: null });
  });

  return NextResponse.json({ ok: true });
});
