import { NextResponse } from "next/server";
import { HttpError, readJson, requireUser, withErrors } from "@/lib/server";
import { assertMember, getSplitRoom, splitRefs } from "@/lib/split/server";
import type { Share } from "@/lib/split/types";

/**
 * The person who PAID confirms they've been paid back.
 * Body: { uid, settled } for one share, or { all: true, settled } for the whole expense.
 */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string; tid: string }> }) => {
  const { id, tid } = await params;
  const user = await requireUser(req);
  const body = await readJson(req);
  const settled = body.settled === true;
  const all = body.all === true;
  const uid = typeof body.uid === "string" ? body.uid : null;
  if (!all && !uid) throw new HttpError(400, "Say whose share to update.");
  const { db, roomRef, txRef } = splitRefs(id);

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    const snap = await tx.get(txRef.doc(tid));
    if (!snap.exists) throw new HttpError(404, "This expense was deleted.");
    const paidBy = snap.get("paidBy") as string;
    if (paidBy !== user.uid) throw new HttpError(403, "Only the person who paid can mark shares as settled.");

    const shares = ((snap.get("shares") as Share[]) ?? []).map((s) => {
      if (s.uid === paidBy) return s; // payer's own share is never a debt
      if (all || s.uid === uid) return { ...s, settled };
      return s;
    });
    if (!all && !shares.some((s) => s.uid === uid)) throw new HttpError(400, "That person isn't in this expense.");
    tx.update(txRef.doc(tid), { shares });
  });
  return NextResponse.json({ ok: true });
});
