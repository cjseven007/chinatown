import { NextResponse } from "next/server";
import { getRoom, HttpError, requireUser, roomRefs, withErrors } from "@/lib/server";


/** Participant leaves the lobby (only before the spin starts). */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { db, roomRef, participantsRef } = roomRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getRoom(tx, roomRef);
    if (room.status !== "lobby") throw new HttpError(409, "You can't leave after the spin has started.");
    tx.delete(participantsRef.doc(user.uid));
  });

  return NextResponse.json({ ok: true });
});
