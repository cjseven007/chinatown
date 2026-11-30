import { NextResponse } from "next/server";
import { assertRoomHost, getRoom, HttpError, readJson, requireUser, roomRefs, withErrors } from "@/lib/server";


/** Host removes someone from the lobby. Body: { uid: string } */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { uid } = await readJson(req);
  if (typeof uid !== "string" || !uid) throw new HttpError(400, "Missing uid");
  const { db, roomRef, participantsRef } = roomRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getRoom(tx, roomRef);
    assertRoomHost(room, user.uid);
    // After Start, removing someone would break the matching — so it's only allowed in the lobby.
    if (room.status !== "lobby") throw new HttpError(409, "You can only remove people before the spin starts.");
    tx.delete(participantsRef.doc(uid));
  });

  return NextResponse.json({ ok: true });
});
