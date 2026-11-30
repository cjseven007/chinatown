import { NextResponse } from "next/server";
import { HttpError, requireUser, roomRefs, withErrors } from "@/lib/server";

/** Host deletes a room, including every participant document under it. */
export const DELETE = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { db, roomRef } = roomRefs(id);

  const snap = await roomRef.get();
  if (!snap.exists) return NextResponse.json({ ok: true, alreadyDeleted: true }); // edge case: double delete
  if (snap.get("adminUid") !== user.uid) throw new HttpError(403, "Only the host can delete this room.");

  // Firestore doesn't delete subcollections with their parent, so delete recursively.
  // Anyone still on the room page sees "This room was deleted" instantly (live listener).
  await db.recursiveDelete(roomRef);
  return NextResponse.json({ ok: true });
});
