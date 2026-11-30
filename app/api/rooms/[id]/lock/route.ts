import { NextResponse } from "next/server";
import { assertRoomHost, getRoom, HttpError, readJson, requireUser, roomRefs, withErrors } from "@/lib/server";


/** Host locks/unlocks the lobby. Body: { locked: boolean } */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { locked } = await readJson(req);
  if (typeof locked !== "boolean") throw new HttpError(400, "Missing locked");
  const { db, roomRef } = roomRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getRoom(tx, roomRef);
    assertRoomHost(room, user.uid);
    if (room.status !== "lobby") throw new HttpError(409, "The room has already started.");
    tx.update(roomRef, { locked });
  });

  return NextResponse.json({ ok: true, locked });
});
