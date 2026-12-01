import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { HttpError, requireUser, withErrors } from "@/lib/server";
import { splitRefs } from "@/lib/split/server";

/**
 * Owner deletes the room — only while it has NO expenses (so nobody's records are lost).
 * Members, pending invites and any leftover payment history are deleted with it.
 */
export const DELETE = withErrors(
  async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    const user = await requireUser(req);
    const { db, roomRef } = splitRefs(id);
    const snap = await roomRef.get();
    if (!snap.exists)
      return NextResponse.json({ ok: true, alreadyDeleted: true });
    if (snap.get("ownerUid") !== user.uid)
      throw new HttpError(403, "Only the room owner can delete it.");

    const anyExpense = await roomRef.collection("transactions").limit(1).get();
    if (!anyExpense.empty) {
      throw new HttpError(
        409,
        "This room has expenses, so it can't be deleted. Delete all expenses first.",
      );
    }

    const invites = await getAdminDb()
      .collection("splitInvites")
      .where("roomId", "==", id)
      .get();
    const batch = db.batch();
    invites.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    await db.recursiveDelete(roomRef);
    return NextResponse.json({ ok: true });
  },
);
